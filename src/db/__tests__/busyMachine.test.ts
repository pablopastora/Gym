import { eq } from 'drizzle-orm';

import { profile } from '@/db/schema';
import { runSeed } from '@/db/seed';
import { equivalentsForWorkoutExercise } from '@/repositories/exercises';
import { addExerciseToWorkout, completeSet, finishWorkout, startEmptyWorkout, substituteWorkoutExercise, workoutDetailQuery } from '@/repositories/workouts';
import { createTestDb } from '@/test/testDb';

const at = (date: string, h = 18) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d, h).getTime();
};

async function setup() {
  const { db } = createTestDb();
  await runSeed(db);
  await db.update(profile).set({ autoSetPlan: false }).where(eq(profile.id, 1));
  const [p] = await db.select().from(profile);
  return { db, p };
}

describe('máquina ocupada', () => {
  it('propone equivalentes del mismo músculo con otro equipo, primero los ya hechos', async () => {
    const { db, p } = await setup();
    // Historial con press con mancuernas.
    const w0 = await startEmptyWorkout(db, at('2026-12-10'));
    await addExerciseToWorkout(db, w0, 'Dumbbell_Bench_Press', p);
    const d0 = await workoutDetailQuery(db, w0);
    await completeSet(db, d0!.exercises[0].sets[0].id, { weightKg: 30, reps: 10 });
    await finishWorkout(db, w0, at('2026-12-10', 19));

    const w = await startEmptyWorkout(db, at('2026-12-17'));
    await addExerciseToWorkout(db, w, 'Machine_Bench_Press', p);
    const d = await workoutDetailQuery(db, w);
    const eq6 = await equivalentsForWorkoutExercise(db, d!.exercises[0].id);
    expect(eq6.length).toBeGreaterThan(2);
    expect(eq6[0].exercise.id).toBe('Dumbbell_Bench_Press');
    for (const e of eq6) {
      expect(e.exercise.primaryMuscles).toContain('chest');
      expect(e.exercise.id).not.toBe('Machine_Bench_Press');
    }
    expect(eq6.slice(0, 3).every((e) => e.exercise.equipment !== 'machine')).toBe(true);

    // Al cambiar, las series salen con la última vez del nuevo ejercicio.
    await substituteWorkoutExercise(db, d!.exercises[0].id, 'Dumbbell_Bench_Press', p);
    const after = await workoutDetailQuery(db, w);
    expect(after!.exercises[0].exerciseId).toBe('Dumbbell_Bench_Press');
    expect(after!.exercises[0].sets.filter((s) => s.setType !== 'calentamiento').every((s) => s.weightKg === 30 && s.reps === 10)).toBe(true);
  });

  it('series rellenadas y marcables de un toque: sin historial, repes con el mínimo del rango', async () => {
    const { db, p } = await setup();
    const w = await startEmptyWorkout(db, at('2026-12-17'));
    await addExerciseToWorkout(db, w, 'Leg_Extensions', p);
    const d = await workoutDetailQuery(db, w);
    const we = d!.exercises[0];
    expect(we.sets.every((s) => s.reps === we.repMin)).toBe(true);
    await substituteWorkoutExercise(db, we.id, 'Leg_Press', p);
    const d2 = await workoutDetailQuery(db, w);
    expect(d2!.exercises[0].sets.every((s) => s.reps != null && s.reps > 0)).toBe(true);
  });
});
