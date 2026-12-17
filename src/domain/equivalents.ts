/**
 * «Máquina ocupada»: ejercicios equivalentes al actual (mismo músculo principal y
 * patrón parecido) con otro equipamiento, priorizando los que ya has hecho.
 */
import { EQUIPMENT_LABELS, muscleLabel } from '@/data/labels';

export interface EqExercise {
  id: string;
  nameEs: string;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  equipment: string | null;
  kind: string;
  category: string;
  curated?: boolean;
  isFavorite?: boolean;
}

export interface Equivalent<E extends EqExercise> {
  exercise: E;
  score: number;
  reason: string;
}

const overlap = (a: string[], b: string[]) => a.filter((x) => b.includes(x)).length;

/** Equipos que suelen ser una estación concreta (los que pueden estar ocupados). */
const STATION = new Set(['machine', 'cable', 'barbell', 'e-z curl bar', 'other']);

export function equivalentExercises<E extends EqExercise>(
  current: EqExercise,
  all: E[],
  opts: { usedIds?: Set<string>; excludeIds?: Set<string>; limit?: number } = {},
): Equivalent<E>[] {
  const out: Equivalent<E>[] = [];
  for (const e of all) {
    if (e.id === current.id || opts.excludeIds?.has(e.id)) continue;
    if (e.category === 'cardio' || e.category === 'stretching' || e.kind === 'cardio' || e.kind === 'estiramiento') continue;
    const shared = overlap(e.primaryMuscles, current.primaryMuscles);
    if (!shared) continue;
    let score = shared * 3;
    if (e.primaryMuscles.length === current.primaryMuscles.length && shared === current.primaryMuscles.length) score += 3;
    score += overlap(e.secondaryMuscles, current.secondaryMuscles) * 0.5;
    if (e.kind === current.kind) score += 2;
    const otherEquipment = (e.equipment ?? '') !== (current.equipment ?? '');
    // La máquina está ocupada: mejor otro equipo (mancuernas, polea, peso corporal…).
    if (otherEquipment) score += STATION.has(current.equipment ?? '') ? 3 : 1;
    if (opts.usedIds?.has(e.id)) score += 2.5;
    if (e.curated) score += 1;
    if (e.isFavorite) score += 1;
    const eq = e.equipment ? (EQUIPMENT_LABELS[e.equipment] ?? e.equipment) : 'peso corporal';
    const reason = [`${e.primaryMuscles.map(muscleLabel).join(', ')}`, eq, opts.usedIds?.has(e.id) ? 'ya lo has hecho' : null].filter(Boolean).join(' · ');
    out.push({ exercise: e, score, reason });
  }
  return out.sort((a, b) => b.score - a.score || a.exercise.nameEs.localeCompare(b.exercise.nameEs, 'es')).slice(0, opts.limit ?? 6);
}
