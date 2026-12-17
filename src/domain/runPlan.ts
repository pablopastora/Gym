/**
 * Plan para empezar a correr desde cero (plan propio): 10 semanas, 3 sesiones por semana,
 * alternando correr y caminar. Cada sesión empieza con 5 min caminando y acaba con 5 min
 * de vuelta a la calma. La parte de correr crece poco a poco hasta 30 min seguidos.
 */
import { addDays } from './dates';
import { weekdayOf } from './weekPlan';

export interface RunWeek {
  week: number;
  reps: number;
  runS: number;
  walkS: number;
  note: string;
}

export const WARMUP_S = 5 * 60;
export const COOLDOWN_S = 5 * 60;
export const SESSIONS_PER_WEEK = 3;

export const RUN_PLAN: RunWeek[] = [
  { week: 1, reps: 8, runS: 60, walkS: 90, note: 'Trote muy suave: debes poder hablar.' },
  { week: 2, reps: 6, runS: 90, walkS: 120, note: 'Mismo ritmo cómodo, algo más de tiempo corriendo.' },
  { week: 3, reps: 5, runS: 120, walkS: 120, note: 'Si te cuesta, repite la semana: no hay prisa.' },
  { week: 4, reps: 4, runS: 180, walkS: 90, note: 'Tramos de 3 minutos: céntrate en respirar tranquilo.' },
  { week: 5, reps: 3, runS: 300, walkS: 120, note: 'Primeros 5 minutos seguidos.' },
  { week: 6, reps: 3, runS: 360, walkS: 90, note: 'Más corriendo, menos caminando.' },
  { week: 7, reps: 2, runS: 600, walkS: 120, note: 'Dos bloques de 10 minutos.' },
  { week: 8, reps: 2, runS: 720, walkS: 60, note: 'Casi seguido: solo 1 minuto caminando en medio.' },
  { week: 9, reps: 1, runS: 1500, walkS: 0, note: '25 minutos seguidos.' },
  { week: 10, reps: 1, runS: 1800, walkS: 0, note: '¡30 minutos seguidos! Objetivo cumplido.' },
];

export type SegmentKind = 'calentamiento' | 'correr' | 'caminar' | 'vuelta_calma';

export interface Segment {
  kind: SegmentKind;
  seconds: number;
  /** Número de bloque de correr/caminar (1..reps). */
  rep?: number;
}

export const SEGMENT_LABEL: Record<SegmentKind, string> = {
  calentamiento: 'Calentamiento · camina',
  correr: 'Corre',
  caminar: 'Camina',
  vuelta_calma: 'Vuelta a la calma · camina',
};

export function weekPlan(week: number): RunWeek {
  return RUN_PLAN[Math.min(Math.max(1, week), RUN_PLAN.length) - 1];
}

export function sessionSegments(week: number): Segment[] {
  const w = weekPlan(week);
  const out: Segment[] = [{ kind: 'calentamiento', seconds: WARMUP_S }];
  for (let i = 1; i <= w.reps; i++) {
    out.push({ kind: 'correr', seconds: w.runS, rep: i });
    // Sin tramo de caminar tras el último bloque: ya viene la vuelta a la calma.
    if (w.walkS > 0 && i < w.reps) out.push({ kind: 'caminar', seconds: w.walkS, rep: i });
  }
  out.push({ kind: 'vuelta_calma', seconds: COOLDOWN_S });
  return out;
}

export const totalSeconds = (segs: Segment[]) => segs.reduce((a, s) => a + s.seconds, 0);
export const runSeconds = (segs: Segment[]) => segs.filter((s) => s.kind === 'correr').reduce((a, s) => a + s.seconds, 0);

export interface SegmentPosition {
  index: number;
  segment: Segment;
  /** Segundos que quedan del tramo actual. */
  remaining: number;
  /** Segundos que quedan de toda la sesión. */
  totalRemaining: number;
  done: boolean;
}

/** Tramo en el que se está tras `elapsedS` segundos. */
export function segmentAt(segs: Segment[], elapsedS: number): SegmentPosition {
  const total = totalSeconds(segs);
  let acc = 0;
  for (let i = 0; i < segs.length; i++) {
    if (elapsedS < acc + segs[i].seconds) {
      return { index: i, segment: segs[i], remaining: acc + segs[i].seconds - elapsedS, totalRemaining: total - elapsedS, done: false };
    }
    acc += segs[i].seconds;
  }
  const last = segs.length - 1;
  return { index: last, segment: segs[last], remaining: 0, totalRemaining: 0, done: true };
}

/** Segundos desde el inicio en que empieza cada tramo (para programar avisos). */
export function segmentStarts(segs: Segment[]): number[] {
  const out: number[] = [];
  let acc = 0;
  for (const s of segs) {
    out.push(acc);
    acc += s.seconds;
  }
  return out;
}

export interface RunPlanState {
  week: number;
  session: number;
}

/** Tras completar una sesión: siguiente sesión, o siguiente semana tras la 3.ª. */
export function advanceRunPlan(s: RunPlanState): RunPlanState & { finished: boolean } {
  if (s.session < SESSIONS_PER_WEEK) return { week: s.week, session: s.session + 1, finished: false };
  if (s.week >= RUN_PLAN.length) return { week: RUN_PLAN.length, session: SESSIONS_PER_WEEK, finished: true };
  return { week: s.week + 1, session: 1, finished: false };
}

/** Repetir la semana: vuelve a la sesión 1 de la misma semana. */
export function repeatRunWeek(s: RunPlanState): RunPlanState {
  return { week: s.week, session: 1 };
}

export const runPlanKey = (s: RunPlanState) => `S${s.week}-${s.session}`;

/** Días de correr por defecto: martes, jueves y sábado (sin pisar los de fuerza si se puede). */
export function defaultRunDays(trainingWeekdays: number[]): number[] {
  const free = [2, 4, 6, 7, 3, 5, 1].filter((d) => !trainingWeekdays.includes(d));
  const pick = (free.length >= 3 ? free : [2, 4, 6]).slice(0, 3);
  return pick.sort((a, b) => a - b);
}

/** Próximas fechas de correr (desde `from`, incluida) según los días elegidos. */
export function nextRunDates(from: string, days: number[], count: number): string[] {
  const out: string[] = [];
  if (!days.length) return out;
  for (let d = from; out.length < count; d = addDays(d, 1)) if (days.includes(weekdayOf(d))) out.push(d);
  return out;
}

/** Intensidad para estimar las kcal: según la parte del tiempo corriendo. */
export function runIntensity(segs: Segment[]): 'suave' | 'moderada' {
  return runSeconds(segs) / totalSeconds(segs) >= 0.5 ? 'moderada' : 'suave';
}

export function fmtClock(s: number): string {
  const m = Math.floor(Math.max(0, s) / 60);
  const sec = Math.floor(Math.max(0, s) % 60);
  return `${m}:${String(sec).padStart(2, '0')}`;
}
