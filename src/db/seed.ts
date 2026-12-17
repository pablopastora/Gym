import { eq, max, sql } from 'drizzle-orm';

import { DEFAULT_ROUTINE, DEFAULT_ROUTINE_NAME } from '@/data/defaultRoutine';
import { buildExerciseLibrary } from '@/data/library';
import { LIBRARY_ROUTINE_NAME, librarySessionName, SESSION_LIBRARY, SESSION_LIBRARY_VERSION } from '@/data/sessionLibrary';

import { seedBaseFoods } from '@/repositories/foods';
import { backfillKcal } from '@/repositories/kcal';

import { appMeta, exercise, profile, routine, routineDay, routineExercise } from './schema';
import type { AppDb } from './types';

/** Súbelo cuando cambien free-exercise-db.json o las fichas curadas para reaplicarlas. */
export const LIBRARY_VERSION = 2;

async function getMeta(db: AppDb, key: string): Promise<string | undefined> {
  const rows = await db.select().from(appMeta).where(eq(appMeta.key, key));
  return rows[0]?.value;
}

async function setMeta(db: AppDb, key: string, value: string) {
  await db
    .insert(appMeta)
    .values({ key, value })
    .onConflictDoUpdate({ target: appMeta.key, set: { value } });
}

/** Inserta o actualiza la biblioteca preservando favoritos y datos del usuario. */
export async function seedExerciseLibrary(db: AppDb) {
  const rows = buildExerciseLibrary();
  // Lotes pequeños: en la vista previa web cada operación síncrona tiene un tiempo límite.
  const CHUNK = 10;
  for (let i = 0; i < rows.length; i += CHUNK) {
    await db
      .insert(exercise)
      .values(rows.slice(i, i + CHUNK))
      .onConflictDoUpdate({
        target: exercise.id,
        set: {
          nameEs: sql`excluded.name_es`,
          nameEn: sql`excluded.name_en`,
          curated: sql`excluded.curated`,
          primaryMuscles: sql`excluded.primary_muscles`,
          secondaryMuscles: sql`excluded.secondary_muscles`,
          equipment: sql`excluded.equipment`,
          category: sql`excluded.category`,
          level: sql`excluded.level`,
          bodyRegion: sql`excluded.body_region`,
          kind: sql`excluded.kind`,
          defaultRestS: sql`excluded.default_rest_s`,
          instructions: sql`excluded.instructions`,
          commonErrors: sql`excluded.common_errors`,
          techniqueNote: sql`excluded.technique_note`,
          images: sql`excluded.images`,
          mediaAttribution: sql`excluded.media_attribution`,
        },
      });
  }
  return rows.length;
}

export async function seedDefaultRoutine(db: AppDb): Promise<number> {
  const [r] = await db
    .insert(routine)
    .values({
      name: DEFAULT_ROUTINE_NAME,
      notes: 'Rutina por defecto. Puedes editarla, duplicarla o crear las tuyas.',
      isActive: true,
    })
    .returning({ id: routine.id });
  for (const [i, day] of DEFAULT_ROUTINE.entries()) {
    const [d] = await db
      .insert(routineDay)
      .values({
        routineId: r.id,
        name: day.name,
        sortOrder: i,
        isOptional: day.isOptional ?? false,
        cardioNote: day.cardioNote ?? null,
      })
      .returning({ id: routineDay.id });
    await db.insert(routineExercise).values(
      day.exercises.map((e, j) => ({
        routineDayId: d.id,
        exerciseId: e.exerciseId,
        sortOrder: j,
        sets: e.sets,
        repMin: e.repMin,
        repMax: e.repMax,
        restS: e.restS ?? null,
        warmupSets: e.warmupSets ?? 0,
        notes: e.notes ?? null,
      })),
    );
  }
  return r.id;
}

/**
 * Carga la biblioteca de sesiones: crea la rutina-biblioteca si no existe y añade las
 * sesiones que falten (por nombre). No toca las que ya existen, editadas o no.
 */
export async function seedSessionLibrary(db: AppDb) {
  let [lib] = await db.select().from(routine).where(eq(routine.isLibrary, true)).limit(1);
  if (!lib) {
    const [{ m }] = await db.select({ m: max(routine.sortOrder) }).from(routine);
    [lib] = await db
      .insert(routine)
      .values({
        name: LIBRARY_ROUTINE_NAME,
        notes: 'Variantes A, B y C de cada tipo de sesión. Empiézalas con «Cambiar», o duplícalas y edítalas.',
        isActive: false,
        isLibrary: true,
        sortOrder: (m ?? -1) + 1,
      })
      .returning();
  }
  const days = await db.select({ name: routineDay.name }).from(routineDay).where(eq(routineDay.routineId, lib.id));
  const have = new Set(days.map((d) => d.name));
  const known = new Set((await db.select({ id: exercise.id }).from(exercise)).map((x) => x.id));
  let order = days.length;
  for (const sess of SESSION_LIBRARY) {
    const name = librarySessionName(sess);
    if (have.has(name)) continue;
    const [d] = await db
      .insert(routineDay)
      .values({ routineId: lib.id, name, sortOrder: order++, category: sess.category })
      .returning({ id: routineDay.id });
    const rows = sess.exercises
      .filter((x) => known.has(x.exerciseId))
      .map((x, j) => ({ routineDayId: d.id, exerciseId: x.exerciseId, sortOrder: j, sets: x.sets, repMin: x.repMin, repMax: x.repMax, warmupSets: x.warmupSets ?? 0 }));
    if (rows.length) await db.insert(routineExercise).values(rows);
  }
}

/** Idempotente: se ejecuta en cada arranque tras las migraciones. */
export async function runSeed(db: AppDb) {
  await db.insert(profile).values({ id: 1 }).onConflictDoNothing();

  const libVersion = Number((await getMeta(db, 'library_version')) ?? 0);
  if (libVersion < LIBRARY_VERSION) {
    await seedExerciseLibrary(db);
    await setMeta(db, 'library_version', String(LIBRARY_VERSION));
  }

  if (!(await getMeta(db, 'default_routine_seeded'))) {
    await seedDefaultRoutine(db);
    await setMeta(db, 'default_routine_seeded', '1');
  }

  // Biblioteca de sesiones (variantes A/B/C), como rutina inactiva y editable.
  if (Number((await getMeta(db, 'session_library_version')) ?? 0) < SESSION_LIBRARY_VERSION) {
    await seedSessionLibrary(db);
    await setMeta(db, 'session_library_version', String(SESSION_LIBRARY_VERSION));
  }

  // Alimentos básicos (lista local) para el diario de comidas.
  await seedBaseFoods(db);

  // Kcal de entrenos y cardio anteriores (una vez por versión del cálculo):
  // v2 = cardio con ecuaciones ACSM/MET por intensidad y fuerza sin ejercicios de cardio.
  if (!(await getMeta(db, 'kcal_backfill_v2'))) {
    await backfillKcal(db);
    await setMeta(db, 'kcal_backfill_v2', '1');
  }
}
