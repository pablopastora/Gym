import { and, asc, eq } from 'drizzle-orm';

import { profile, routine, routineDay, routineExercise } from '@/db/schema';
import { runSeed } from '@/db/seed';
import { getWeekPlan } from '@/repositories/plan';
import { deleteRoutine, getActiveRoutineId } from '@/repositories/routines';
import { duplicateDay, listSessions, sessionSuggestions } from '@/repositories/sessions';
import { completeSet, finishWorkout, startWorkoutFromDay, workoutDetailQuery } from '@/repositories/workouts';
import { createTestDb } from '@/test/testDb';

const at = (date: string, h = 18) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d, h).getTime();
};

async function setup() {
  const { db } = createTestDb();
  await runSeed(db);
  await db.update(profile).set({ autoSetPlan: false, trainingWeekdays: [1, 2, 3, 4, 5, 6, 7] });
  const [p] = await db.select().from(profile);
  const rid = (await getActiveRoutineId(db))!;
  const mine = await db.select().from(routineDay).where(eq(routineDay.routineId, rid)).orderBy(asc(routineDay.sortOrder));
  const [lib] = await db.select().from(routine).where(eq(routine.isLibrary, true));
  const libDays = await db.select().from(routineDay).where(eq(routineDay.routineId, lib.id)).orderBy(asc(routineDay.sortOrder));
  const train = async (dayId: number, date: string) => {
    const w = await startWorkoutFromDay(db, dayId, p, at(date));
    const d = await workoutDetailQuery(db, w);
    await completeSet(db, d!.exercises[0].sets.at(-1)!.id, { weightKg: 50, reps: 8 });
    await finishWorkout(db, w, at(date, 19));
  };
  return { db, mine, libDays, train };
}

describe('elegir sesión', () => {
  it('si haces otra sesión (de la biblioteca o de tu rutina), la que tocaba sigue pendiente', async () => {
    const { db, mine, libDays, train } = await setup();
    await train(mine[0].id, '2026-12-14');
    let { plan } = await getWeekPlan(db, '2026-12-15');
    expect(plan.todayEntry.session?.id).toBe(mine[1].id);
    // Hoy hace «Pierna A» de la biblioteca: mañana sigue tocando el día 2.
    await train(libDays.find((d) => d.name === 'Pierna A')!.id, '2026-12-15');
    ({ plan } = await getWeekPlan(db, '2026-12-16'));
    expect(plan.todayEntry.session?.id).toBe(mine[1].id);
    // Hace el día 3 de su rutina en lugar del 2: el 2 sigue pendiente.
    await train(mine[2].id, '2026-12-16');
    ({ plan } = await getWeekPlan(db, '2026-12-17'));
    expect(plan.todayEntry.session?.id).toBe(mine[1].id);
    expect(plan.days.find((d) => d.date === '2026-12-18')!.session?.id).toBe(mine[3].id);
  });

  it('lista con duración, última vez, tipo y sugerencias por músculos descansados', async () => {
    const { db, mine, train } = await setup();
    await train(mine[0].id, '2026-12-16');
    const list = await listSessions(db);
    expect(list.filter((s) => s.isLibrary)).toHaveLength(24);
    const first = list.find((s) => s.id === mine[0].id)!;
    expect(first.lastDone).toBe('2026-12-16');
    expect(first.minutes).toBeGreaterThan(20);
    expect(first.category).toBe('pecho_triceps');
    const { suggestions, rest } = await sessionSuggestions(db, '2026-12-17', list);
    expect(rest.get('pecho')).toBe(1);
    expect(suggestions.length).toBe(3);
    for (const s of suggestions) expect(s.session.groups.has('pecho')).toBe(false);
  });

  it('duplicar una sesión de la biblioteca en tu rutina o en el mismo sitio', async () => {
    const { db, libDays } = await setup();
    const src = libDays[0];
    const rid = (await getActiveRoutineId(db))!;
    const a = await duplicateDay(db, src.id, rid);
    expect(a.routineId).toBe(rid);
    const b = await duplicateDay(db, src.id);
    const [copy] = await db.select().from(routineDay).where(eq(routineDay.id, b.dayId));
    expect(copy.name).toBe(`${src.name} (copia)`);
    const n = async (id: number) => (await db.select().from(routineExercise).where(eq(routineExercise.routineDayId, id))).length;
    expect(await n(a.dayId)).toBe(await n(src.id));
    expect(await n(b.dayId)).toBe(await n(src.id));
  });

  it('al borrar la rutina activa no se activa la biblioteca', async () => {
    const { db } = await setup();
    await deleteRoutine(db, (await getActiveRoutineId(db))!);
    expect(await db.select().from(routine).where(and(eq(routine.isLibrary, true), eq(routine.isActive, true)))).toHaveLength(0);
  });
});
