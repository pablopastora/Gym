import { and, desc, eq, isNotNull, like } from 'drizzle-orm';

import { cardioSession, profile } from '@/db/schema';
import type { AppDb } from '@/db/types';
import { addDays } from '@/domain/dates';
import { advanceRunPlan, defaultRunDays, nextRunDates, repeatRunWeek, runIntensity, runPlanKey, runSeconds, sessionSegments, totalSeconds, weekPlan, type Segment } from '@/domain/runPlan';
import { resolveTrainingWeekdays } from '@/domain/weekPlan';

import { addCardio } from './cardio';

async function getProfile(db: AppDb) {
  const [p] = await db.select().from(profile).where(eq(profile.id, 1));
  return p;
}

/** Estado del plan de correr: semana, sesión, tramos, próximos días y sesiones hechas. */
export async function runPlanStatus(db: AppDb, today: string) {
  const p = await getProfile(db);
  const days = p.runPlanDays?.length ? p.runPlanDays : defaultRunDays(resolveTrainingWeekdays(p));
  const state = { week: p.runPlanWeek, session: p.runPlanSession };
  const segments = sessionSegments(state.week);
  const history = await db
    .select({ id: cardioSession.id, date: cardioSession.date, key: cardioSession.runPlanKey, min: cardioSession.durationMin, kcal: cardioSession.kcal })
    .from(cardioSession)
    .where(isNotNull(cardioSession.runPlanKey))
    .orderBy(desc(cardioSession.date), desc(cardioSession.id));
  const thisWeek = await db
    .select({ key: cardioSession.runPlanKey })
    .from(cardioSession)
    .where(like(cardioSession.runPlanKey, `S${state.week}-%`));
  const doneToday = history.some((h) => h.date === today);
  return {
    active: p.runPlanActive,
    state,
    week: weekPlan(state.week),
    days,
    segments,
    totalS: totalSeconds(segments),
    runS: runSeconds(segments),
    nextDates: p.runPlanActive ? nextRunDates(doneToday ? addDays(today, 1) : today, days, 6) : [],
    doneThisWeek: thisWeek.length,
    history,
    isRunDayToday: p.runPlanActive && !doneToday && nextRunDates(today, days, 1)[0] === today,
  };
}

export async function startRunPlan(db: AppDb, days: number[]) {
  await db.update(profile).set({ runPlanActive: true, runPlanWeek: 1, runPlanSession: 1, runPlanDays: days }).where(eq(profile.id, 1));
}

export async function setRunPlanActive(db: AppDb, active: boolean) {
  await db.update(profile).set({ runPlanActive: active }).where(eq(profile.id, 1));
}

export async function setRunDays(db: AppDb, days: number[]) {
  await db.update(profile).set({ runPlanDays: [...new Set(days)].sort((a, b) => a - b) }).where(eq(profile.id, 1));
}

export async function repeatCurrentWeek(db: AppDb) {
  const p = await getProfile(db);
  const s = repeatRunWeek({ week: p.runPlanWeek, session: p.runPlanSession });
  await db.update(profile).set({ runPlanWeek: s.week, runPlanSession: s.session }).where(eq(profile.id, 1));
}

/** Volver a una semana anterior (si costó demasiado). */
export async function setRunWeek(db: AppDb, week: number) {
  await db.update(profile).set({ runPlanWeek: weekPlan(week).week, runPlanSession: 1 }).where(eq(profile.id, 1));
}

/**
 * Guarda la sesión como cardio («Correr», con kcal estimadas) y, si `advance`, pasa a la
 * siguiente sesión del plan. Con `advance` false se repite la misma sesión.
 */
export async function completeRunSession(db: AppDb, p: { date: string; elapsedS: number; segments: Segment[]; advance: boolean }) {
  const prof = await getProfile(db);
  const state = { week: prof.runPlanWeek, session: prof.runPlanSession };
  const runMin = Math.round(runSeconds(p.segments) / 60);
  const res = await addCardio(db, {
    date: p.date,
    type: 'Correr',
    durationMin: Math.max(1, Math.round(p.elapsedS / 60)),
    intensity: runIntensity(p.segments),
    notes: `Plan correr · semana ${state.week}, sesión ${state.session} (${runMin} min corriendo)`,
    runPlanKey: runPlanKey(state),
  });
  let finished = false;
  if (p.advance) {
    const next = advanceRunPlan(state);
    finished = next.finished;
    await db.update(profile).set({ runPlanWeek: next.week, runPlanSession: next.session }).where(eq(profile.id, 1));
  }
  return { kcal: res.kcal, finished };
}

/** Sesiones del plan hechas en una fecha (para el calendario). */
export function runPlanDoneQuery(db: AppDb) {
  return db.select({ date: cardioSession.date, key: cardioSession.runPlanKey }).from(cardioSession).where(and(isNotNull(cardioSession.runPlanKey)));
}
