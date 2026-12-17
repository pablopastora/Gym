/**
 * Músculos de free-exercise-db → zonas de la figura del cuerpo (react-native-body-highlighter),
 * con nombres en español. Distingue cuádriceps, isquios, glúteo, gemelo, etc.
 */
import { diffDays } from './dates';

export type BodySlug =
  | 'chest'
  | 'deltoids'
  | 'biceps'
  | 'triceps'
  | 'forearm'
  | 'upper-back'
  | 'trapezius'
  | 'lower-back'
  | 'abs'
  | 'obliques'
  | 'quadriceps'
  | 'hamstring'
  | 'gluteal'
  | 'calves'
  | 'adductors'
  | 'neck';

export const MUSCLE_TO_SLUGS: Record<string, BodySlug[]> = {
  chest: ['chest'],
  shoulders: ['deltoids'],
  biceps: ['biceps'],
  triceps: ['triceps'],
  forearms: ['forearm'],
  lats: ['upper-back'],
  'middle back': ['upper-back', 'trapezius'],
  traps: ['trapezius'],
  'lower back': ['lower-back'],
  abdominals: ['abs', 'obliques'],
  quadriceps: ['quadriceps'],
  hamstrings: ['hamstring'],
  glutes: ['gluteal'],
  abductors: ['gluteal'],
  calves: ['calves'],
  adductors: ['adductors'],
  neck: ['neck'],
};

export const SLUG_LABEL: Record<BodySlug, string> = {
  chest: 'Pecho',
  deltoids: 'Hombro',
  biceps: 'Bíceps',
  triceps: 'Tríceps',
  forearm: 'Antebrazo',
  'upper-back': 'Dorsal y espalda alta',
  trapezius: 'Trapecio',
  'lower-back': 'Lumbar',
  abs: 'Abdominales',
  obliques: 'Oblicuos',
  quadriceps: 'Cuádriceps',
  hamstring: 'Isquiotibiales',
  gluteal: 'Glúteo',
  calves: 'Gemelo',
  adductors: 'Aductores',
  neck: 'Cuello',
};

/** Objetivo semanal orientativo de series por zona (principal = 1, secundario = 0,5). */
export const SLUG_WEEKLY_TARGET: Record<BodySlug, number> = {
  chest: 10,
  'upper-back': 10,
  deltoids: 8,
  quadriceps: 8,
  hamstring: 6,
  gluteal: 6,
  biceps: 6,
  triceps: 6,
  calves: 6,
  abs: 4,
  trapezius: 4,
  obliques: 3,
  'lower-back': 3,
  forearm: 3,
  adductors: 3,
  neck: 0,
};

/** Zonas que se vigilan como «descuidadas» (las demás se trabajan de forma indirecta). */
export const TRACKED_SLUGS: BodySlug[] = ['chest', 'upper-back', 'deltoids', 'biceps', 'triceps', 'quadriceps', 'hamstring', 'gluteal', 'calves', 'abs', 'trapezius', 'lower-back'];

export function slugsOf(muscles: string[]): BodySlug[] {
  return [...new Set(muscles.flatMap((m) => MUSCLE_TO_SLUGS[m] ?? []))];
}

export type HighlightLevel = 'principal' | 'secundario';

/** Zonas de un ejercicio: principales (color fuerte) y secundarias (suave). */
export function exerciseHighlights(primary: string[], secondary: string[]): { slug: BodySlug; level: HighlightLevel }[] {
  const p = slugsOf(primary);
  const s = slugsOf(secondary).filter((x) => !p.includes(x));
  return [...p.map((slug) => ({ slug, level: 'principal' as const })), ...s.map((slug) => ({ slug, level: 'secundario' as const }))];
}

export type WeekLevel = 'nada' | 'bajo' | 'medio' | 'objetivo';

export interface SlugWeek {
  slug: BodySlug;
  label: string;
  sets: number;
  target: number;
  level: WeekLevel;
}

/** Series de la semana por zona (principal 1, secundario 0,5). */
export function weeklySlugSets(entries: { primaryMuscles: string[]; secondaryMuscles: string[]; sets: number }[]): SlugWeek[] {
  const totals = new Map<BodySlug, number>();
  for (const e of entries) {
    const p = slugsOf(e.primaryMuscles);
    for (const s of p) totals.set(s, (totals.get(s) ?? 0) + e.sets);
    for (const s of slugsOf(e.secondaryMuscles)) if (!p.includes(s)) totals.set(s, (totals.get(s) ?? 0) + e.sets * 0.5);
  }
  return TRACKED_SLUGS.map((slug) => {
    const sets = Math.round((totals.get(slug) ?? 0) * 2) / 2;
    const target = SLUG_WEEKLY_TARGET[slug];
    const r = target ? sets / target : 1;
    return { slug, label: SLUG_LABEL[slug], sets, target, level: sets === 0 ? 'nada' : r < 0.5 ? 'bajo' : r < 1 ? 'medio' : 'objetivo' };
  });
}

export interface Neglected {
  slug: BodySlug;
  label: string;
  /** Días desde la última vez como músculo principal (null = sin registros recientes). */
  days: number | null;
  sets: number;
  target: number;
}

/**
 * Zonas descuidadas: menos de la mitad del objetivo esta semana y 7 días o más sin
 * trabajarlas como músculo principal. Primero las que llevan más tiempo.
 */
export function neglectedSlugs(week: SlugWeek[], history: { date: string; primaryMuscles: string[] }[], today: string): Neglected[] {
  const last = new Map<BodySlug, string>();
  for (const h of history) for (const s of slugsOf(h.primaryMuscles)) if (!last.has(s) || last.get(s)! < h.date) last.set(s, h.date);
  return week
    .filter((w) => w.sets < w.target * 0.5)
    .map((w) => ({ slug: w.slug, label: w.label, sets: w.sets, target: w.target, days: last.has(w.slug) ? diffDays(last.get(w.slug)!, today) : null }))
    .filter((n) => n.days == null || n.days >= 7)
    .sort((a, b) => (b.days ?? 999) - (a.days ?? 999));
}
