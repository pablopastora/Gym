import { and, asc, desc, eq, gte, isNotNull, max } from 'drizzle-orm';

import { exercise, profile, routine, routineDay, routineExercise, workout, workoutExercise, workoutSet } from '@/db/schema';
import type { AppDb } from '@/db/types';
import { addDays } from '@/domain/dates';
import { resolveRest } from '@/domain/exerciseClassify';
import { estimateSessionMinutes } from '@/domain/session';
import { daysSinceByGroup, inferCategory, sessionGroups, suggestSessions, type SessionCandidate } from '@/domain/sessionPicker';

export interface SessionInfo extends SessionCandidate {
  routineId: number;
  routineName: string;
  isLibrary: boolean;
  isActiveRoutine: boolean;
  category: string | null;
  minutes: number;
  exerciseCount: number;
  exerciseNames: string[];
  /** Última vez que se hizo (fecha) o null. */
  lastDone: string | null;
}

/** Todas las sesiones (días de todas las rutinas, incluida la biblioteca) con su información. */
export async function listSessions(db: AppDb): Promise<SessionInfo[]> {
  const [p] = await db.select().from(profile).limit(1);
  const routines = await db.query.routine.findMany({
    orderBy: [desc(routine.isActive), asc(routine.isLibrary), asc(routine.sortOrder)],
    with: {
      days: {
        orderBy: asc(routineDay.sortOrder),
        with: { exercises: { orderBy: asc(routineExercise.sortOrder), with: { exercise: true } } },
      },
    },
  });
  const last = await db
    .select({ dayId: workout.routineDayId, date: max(workout.date) })
    .from(workout)
    .where(and(isNotNull(workout.endedAt), isNotNull(workout.routineDayId)))
    .groupBy(workout.routineDayId);
  const lastByDay = new Map(last.map((l) => [l.dayId!, l.date]));
  const out: SessionInfo[] = [];
  for (const r of routines) {
    for (const d of r.days) {
      const groups = sessionGroups(d.exercises.map((e) => ({ primaryMuscles: e.exercise.primaryMuscles, sets: e.sets })));
      out.push({
        id: d.id,
        name: d.name,
        groups,
        routineId: r.id,
        routineName: r.name,
        isLibrary: r.isLibrary,
        isActiveRoutine: r.isActive,
        category: d.category ?? inferCategory(groups),
        minutes: p
          ? estimateSessionMinutes(d.exercises.map((e) => ({ sets: e.sets, warmupSets: e.warmupSets, restS: resolveRest(e.exercise.kind, p, e.exercise.defaultRestS, e.restS) })))
          : 0,
        exerciseCount: d.exercises.length,
        exerciseNames: d.exercises.map((e) => e.exercise.nameEs),
        lastDone: lastByDay.get(d.id) ?? null,
      });
    }
  }
  return out;
}

/** Músculos principales entrenados (series completadas) desde `from`. */
export async function trainedMusclesSince(db: AppDb, from: string) {
  return db
    .select({ date: workout.date, primaryMuscles: exercise.primaryMuscles })
    .from(workoutSet)
    .innerJoin(workoutExercise, eq(workoutExercise.id, workoutSet.workoutExerciseId))
    .innerJoin(workout, eq(workout.id, workoutExercise.workoutId))
    .innerJoin(exercise, eq(exercise.id, workoutExercise.exerciseId))
    .where(and(eq(workoutSet.completed, true), gte(workout.date, from), isNotNull(workout.endedAt)));
}

/** Días sin entrenar por grupo y sesiones sugeridas (las de músculos más descansados). */
export async function sessionSuggestions(db: AppDb, today: string, sessions: SessionInfo[], exclude: number[] = [], limit = 3) {
  const rest = daysSinceByGroup(await trainedMusclesSince(db, addDays(today, -60)), today);
  return { rest, suggestions: suggestSessions(sessions, rest, exclude, limit) };
}

/**
 * Duplica una sesión para editarla: en su misma rutina («… (copia)») o, con
 * `toRoutineId`, al final de otra (p. ej. de la biblioteca a tu rutina activa).
 */
export async function duplicateDay(db: AppDb, dayId: number, toRoutineId?: number | null) {
  const [d] = await db.select().from(routineDay).where(eq(routineDay.id, dayId));
  if (!d) throw new Error('Sesión no encontrada');
  const target = toRoutineId ?? d.routineId;
  const [{ m }] = await db.select({ m: max(routineDay.sortOrder) }).from(routineDay).where(eq(routineDay.routineId, target));
  const [nd] = await db
    .insert(routineDay)
    .values({ routineId: target, name: target === d.routineId ? `${d.name} (copia)` : d.name, sortOrder: (m ?? 0) + 1, isOptional: d.isOptional, cardioNote: d.cardioNote, notes: d.notes, category: d.category })
    .returning({ id: routineDay.id });
  const exs = await db.select().from(routineExercise).where(eq(routineExercise.routineDayId, dayId)).orderBy(asc(routineExercise.sortOrder));
  if (exs.length) await db.insert(routineExercise).values(exs.map(({ id: _id, routineDayId: _r, ...rest }) => ({ ...rest, routineDayId: nd.id })));
  return { routineId: target, dayId: nd.id };
}
