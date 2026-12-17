/**
 * Qué sesión toca y qué sesiones sugerir al cambiar.
 *
 * - Cola de la rutina por ciclos: en cada vuelta se hacen todos los días (sin los
 *   opcionales si entrenas < 5 días). Si haces otro día o una sesión de la biblioteca,
 *   el que tocaba sigue pendiente y es el siguiente.
 * - Sugerencias al cambiar: sesiones cuyos músculos llevan más días sin entrenarse.
 */
import { diffDays } from './dates';
import type { DayRef } from './schedule';
import { MUSCLE_GROUPS } from './search';

/** Días de la rutina que entran en la rotación. */
export function rotationPool<D extends DayRef>(days: D[], daysPerWeek: number): D[] {
  const sorted = [...days].sort((a, b) => a.sortOrder - b.sortOrder);
  const usable = daysPerWeek >= 5 ? sorted : sorted.filter((d) => !d.isOptional);
  return usable.length ? usable : sorted;
}

/**
 * Cola de próximas sesiones. `history`: ids de días de ESTA rutina hechos, en orden
 * cronológico (los de otras rutinas o entrenos libres no cuentan). Primero las
 * pendientes del ciclo actual, en su orden; después, vueltas completas.
 */
export function routineQueue<D extends DayRef>(days: D[], history: number[], daysPerWeek: number, length = 21): D[] {
  const pool = rotationPool(days, daysPerWeek);
  if (!pool.length) return [];
  const ids = new Set(pool.map((d) => d.id));
  const done = new Set<number>();
  let lastDone: number | null = null;
  for (const id of history) {
    if (!ids.has(id)) continue;
    done.add(id);
    lastDone = id;
    if (done.size === pool.length) done.clear();
  }
  // Pendientes del ciclo, empezando por el siguiente al último hecho (así una rotación
  // en orden sigue igual) y dando la vuelta para recoger los que se saltaron.
  const start = lastDone == null ? 0 : (pool.findIndex((d) => d.id === lastDone) + 1) % pool.length;
  const rotated = [...pool.slice(start), ...pool.slice(0, start)];
  const skipped = rotated.filter((d) => !done.has(d.id));
  // Un día saltado (antes del último hecho) va primero: es «el que tocaba».
  const lastIdx = lastDone == null ? -1 : pool.findIndex((d) => d.id === lastDone);
  const behind = skipped.filter((d) => pool.indexOf(d) < lastIdx);
  const ahead = skipped.filter((d) => pool.indexOf(d) > lastIdx);
  // Ciclo recién completado (o sin historial): vuelta entera desde el siguiente al último.
  const pending = done.size === 0 ? rotated : [...behind, ...ahead];
  const out: D[] = [...pending];
  while (out.length < length) out.push(...pool);
  return out.slice(0, Math.max(length, pending.length));
}

// ---------- Músculos ----------

export type MuscleGroupKey = (typeof MUSCLE_GROUPS)[number]['key'];

export function groupsOf(primaryMuscles: string[]): string[] {
  return MUSCLE_GROUPS.filter((g) => g.muscles.some((m) => primaryMuscles.includes(m))).map((g) => g.key);
}

export const GROUP_LABEL: Record<string, string> = Object.fromEntries(MUSCLE_GROUPS.map((g) => [g.key, g.label]));

/** Peso de cada grupo muscular en una sesión (series de sus ejercicios). */
export function sessionGroups(exercises: { primaryMuscles: string[]; sets: number }[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const e of exercises) for (const g of groupsOf(e.primaryMuscles)) m.set(g, (m.get(g) ?? 0) + Math.max(1, e.sets));
  return m;
}

/** Días desde la última vez que se entrenó cada grupo (null = nunca, en el historial). */
export function daysSinceByGroup(history: { date: string; primaryMuscles: string[] }[], today: string): Map<string, number | null> {
  const last = new Map<string, string>();
  for (const h of history) for (const g of groupsOf(h.primaryMuscles)) if (!last.has(g) || last.get(g)! < h.date) last.set(g, h.date);
  return new Map(MUSCLE_GROUPS.map((g) => [g.key, last.has(g.key) ? diffDays(last.get(g.key)!, today) : null]));
}

export interface SessionCandidate {
  id: number;
  name: string;
  groups: Map<string, number>;
}

export interface SessionSuggestion<S extends SessionCandidate> {
  session: S;
  score: number;
  reason: string;
}

/** Tope de días que cuenta un músculo (nunca entrenado = este valor). */
const REST_CAP = 14;

/**
 * Sesiones ordenadas por lo descansados que están sus músculos principales: media de
 * días sin entrenar, ponderada por series. Penaliza trabajar un grupo entrenado ayer.
 */
export function suggestSessions<S extends SessionCandidate>(sessions: S[], rest: Map<string, number | null>, exclude: number[] = [], limit = 3): SessionSuggestion<S>[] {
  const days = (g: string) => Math.min(REST_CAP, rest.get(g) ?? REST_CAP);
  const out: SessionSuggestion<S>[] = [];
  for (const s of sessions) {
    if (exclude.includes(s.id) || !s.groups.size) continue;
    let w = 0;
    let sum = 0;
    let tooSoon = 0;
    for (const [g, sets] of s.groups) {
      w += sets;
      sum += days(g) * sets;
      if (days(g) < 2) tooSoon += sets;
    }
    const score = sum / w - (tooSoon / w) * 5;
    const main = [...s.groups.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2);
    const reason = main
      .map(([g]) => {
        const d = rest.get(g);
        return `${GROUP_LABEL[g] ?? g}: ${d == null ? 'sin registros' : d === 0 ? 'hoy' : d === 1 ? '1 día' : `${d} días`}`;
      })
      .join(' · ');
    out.push({ session: s, score, reason });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}

/** Tipo de sesión deducido de sus músculos (para filtrar días sin categoría). */
export function inferCategory(groups: Map<string, number>): string | null {
  const has = (g: string) => (groups.get(g) ?? 0) > 0;
  const n = [...groups.values()].filter((v) => v > 0).length;
  if (has('pierna') && (has('pecho') || has('espalda')) && n >= 4) return 'full_body';
  if (has('pierna')) return 'pierna';
  if (has('pecho') && has('hombro') && !has('espalda')) return 'empuje';
  if (has('pecho')) return 'pecho_triceps';
  if (has('espalda') && has('biceps') && (groups.get('espalda') ?? 0) >= (groups.get('biceps') ?? 0) * 2) return 'espalda_biceps';
  if (has('espalda')) return 'traccion';
  if (has('hombro')) return 'hombro_abs';
  if (has('biceps') || has('triceps')) return 'brazos';
  return null;
}
