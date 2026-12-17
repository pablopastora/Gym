/**
 * Biblioteca de sesiones: variantes A, B y C de cada tipo de entreno (textos propios).
 * Se cargan como una rutina inactiva «Biblioteca de sesiones», así que se pueden
 * empezar, duplicar y editar con el editor de rutinas. Solo ejercicios con ficha en español.
 */
import type { DefaultRoutineExercise } from './defaultRoutine';

export type SessionCategory = 'pecho_triceps' | 'espalda_biceps' | 'pierna' | 'hombro_abs' | 'empuje' | 'traccion' | 'brazos' | 'full_body';

export const SESSION_CATEGORIES: { key: SessionCategory; label: string }[] = [
  { key: 'pecho_triceps', label: 'Pecho + tríceps' },
  { key: 'espalda_biceps', label: 'Espalda + bíceps' },
  { key: 'pierna', label: 'Pierna' },
  { key: 'hombro_abs', label: 'Hombro + abdominales' },
  { key: 'empuje', label: 'Empuje' },
  { key: 'traccion', label: 'Tracción' },
  { key: 'brazos', label: 'Brazos' },
  { key: 'full_body', label: 'Full body' },
];

export const CATEGORY_LABEL = Object.fromEntries(SESSION_CATEGORIES.map((c) => [c.key, c.label])) as Record<SessionCategory, string>;

export interface LibrarySession {
  category: SessionCategory;
  variant: 'A' | 'B' | 'C';
  exercises: DefaultRoutineExercise[];
}

export const LIBRARY_ROUTINE_NAME = 'Biblioteca de sesiones';
/** Súbelo al cambiar las sesiones: se añaden las nuevas (las existentes y editadas no se tocan). */
export const SESSION_LIBRARY_VERSION = 1;

const e = (exerciseId: string, sets: number, repMin: number, repMax: number, warmupSets = 0): DefaultRoutineExercise => ({ exerciseId, sets, repMin, repMax, warmupSets });

export const SESSION_LIBRARY: LibrarySession[] = [
  // ───── Pecho + tríceps ─────
  {
    category: 'pecho_triceps',
    variant: 'A',
    exercises: [
      e('Barbell_Bench_Press_-_Medium_Grip', 4, 6, 8, 2),
      e('Incline_Dumbbell_Press', 3, 8, 10, 1),
      e('Flat_Bench_Cable_Flyes', 3, 12, 15),
      e('EZ-Bar_Skullcrusher', 3, 8, 12),
      e('Triceps_Pushdown_-_Rope_Attachment', 3, 10, 15),
    ],
  },
  {
    category: 'pecho_triceps',
    variant: 'B',
    exercises: [
      e('Barbell_Incline_Bench_Press_-_Medium_Grip', 4, 6, 8, 2),
      e('Dumbbell_Bench_Press', 3, 8, 10, 1),
      e('Butterfly', 3, 12, 15),
      e('Close-Grip_Barbell_Bench_Press', 3, 8, 10),
      e('Cable_Rope_Overhead_Triceps_Extension', 3, 12, 15),
    ],
  },
  {
    category: 'pecho_triceps',
    variant: 'C',
    exercises: [
      e('Machine_Bench_Press', 4, 8, 10, 1),
      e('Leverage_Incline_Chest_Press', 3, 10, 12),
      e('Cable_Crossover', 3, 12, 15),
      e('Dips_-_Triceps_Version', 3, 8, 12),
      e('Machine_Triceps_Extension', 3, 12, 15),
    ],
  },
  // ───── Espalda + bíceps ─────
  {
    category: 'espalda_biceps',
    variant: 'A',
    exercises: [
      e('Wide-Grip_Lat_Pulldown', 4, 8, 10, 1),
      e('Bent_Over_Barbell_Row', 4, 6, 8, 2),
      e('Seated_Cable_Rows', 3, 10, 12),
      e('Face_Pull', 3, 12, 15),
      e('EZ-Bar_Curl', 3, 8, 12),
      e('Hammer_Curls', 3, 10, 12),
    ],
  },
  {
    category: 'espalda_biceps',
    variant: 'B',
    exercises: [
      e('Pullups', 4, 6, 10, 1),
      e('T-Bar_Row_with_Handle', 4, 8, 10, 1),
      e('One-Arm_Dumbbell_Row', 3, 10, 12),
      e('Straight-Arm_Pulldown', 3, 12, 15),
      e('Barbell_Curl', 3, 8, 10),
      e('Incline_Dumbbell_Curl', 3, 10, 12),
    ],
  },
  {
    category: 'espalda_biceps',
    variant: 'C',
    exercises: [
      e('V-Bar_Pulldown', 4, 10, 12, 1),
      e('Leverage_High_Row', 3, 10, 12),
      e('Seated_One-arm_Cable_Pulley_Rows', 3, 10, 12),
      e('Reverse_Machine_Flyes', 3, 12, 15),
      e('Machine_Preacher_Curls', 3, 10, 12),
      e('Cable_Hammer_Curls_-_Rope_Attachment', 3, 12, 15),
    ],
  },
  // ───── Pierna ─────
  {
    category: 'pierna',
    variant: 'A',
    exercises: [
      e('Barbell_Squat', 4, 5, 8, 3),
      e('Romanian_Deadlift', 3, 8, 10, 1),
      e('Leg_Press', 3, 10, 12),
      e('Lying_Leg_Curls', 3, 10, 12),
      e('Standing_Calf_Raises', 4, 10, 15),
    ],
  },
  {
    category: 'pierna',
    variant: 'B',
    exercises: [
      e('Front_Barbell_Squat', 4, 6, 8, 2),
      e('Barbell_Hip_Thrust', 3, 8, 12, 1),
      e('Split_Squat_with_Dumbbells', 3, 10, 12),
      e('Seated_Leg_Curl', 3, 10, 12),
      e('Leg_Extensions', 3, 12, 15),
      e('Seated_Calf_Raise', 3, 12, 15),
    ],
  },
  {
    category: 'pierna',
    variant: 'C',
    exercises: [
      e('Hack_Squat', 4, 8, 10, 2),
      e('Stiff-Legged_Dumbbell_Deadlift', 3, 10, 12),
      e('Dumbbell_Lunges', 3, 10, 12),
      e('Standing_Leg_Curl', 3, 12, 15),
      e('Thigh_Abductor', 3, 12, 15),
      e('Calf_Press_On_The_Leg_Press_Machine', 3, 12, 15),
    ],
  },
  // ───── Hombro + abdominales ─────
  {
    category: 'hombro_abs',
    variant: 'A',
    exercises: [
      e('Standing_Military_Press', 4, 6, 8, 2),
      e('Side_Lateral_Raise', 4, 12, 15),
      e('Reverse_Flyes', 3, 12, 15),
      e('Cable_Crunch', 3, 12, 15),
      e('Hanging_Leg_Raise', 3, 10, 15),
    ],
  },
  {
    category: 'hombro_abs',
    variant: 'B',
    exercises: [
      e('Dumbbell_Shoulder_Press', 4, 8, 10, 1),
      e('Cable_Seated_Lateral_Raise', 3, 12, 15),
      e('Face_Pull', 3, 12, 15),
      e('Upright_Barbell_Row', 3, 10, 12),
      e('Ab_Roller', 3, 8, 12),
      e('Russian_Twist', 3, 15, 20),
    ],
  },
  {
    category: 'hombro_abs',
    variant: 'C',
    exercises: [
      e('Machine_Shoulder_Military_Press', 4, 8, 12, 1),
      e('One-Arm_Incline_Lateral_Raise', 3, 12, 15),
      e('Cable_Rear_Delt_Fly', 3, 12, 15),
      e('Arnold_Dumbbell_Press', 3, 10, 12),
      e('Ab_Crunch_Machine', 3, 12, 15),
      e('Plank', 3, 30, 60),
    ],
  },
  // ───── Empuje ─────
  {
    category: 'empuje',
    variant: 'A',
    exercises: [
      e('Barbell_Bench_Press_-_Medium_Grip', 4, 6, 8, 2),
      e('Seated_Barbell_Military_Press', 3, 6, 8, 1),
      e('Incline_Dumbbell_Press', 3, 8, 10),
      e('Side_Lateral_Raise', 3, 12, 15),
      e('Triceps_Pushdown_-_Rope_Attachment', 3, 10, 15),
    ],
  },
  {
    category: 'empuje',
    variant: 'B',
    exercises: [
      e('Dumbbell_Shoulder_Press', 4, 8, 10, 2),
      e('Dumbbell_Bench_Press', 3, 8, 10, 1),
      e('Dips_-_Chest_Version', 3, 8, 12),
      e('Cable_Seated_Lateral_Raise', 3, 12, 15),
      e('Lying_Triceps_Press', 3, 10, 12),
    ],
  },
  {
    category: 'empuje',
    variant: 'C',
    exercises: [
      e('Smith_Machine_Incline_Bench_Press', 4, 8, 10, 1),
      e('Leverage_Shoulder_Press', 3, 10, 12),
      e('Cable_Crossover', 3, 12, 15),
      e('Seated_Side_Lateral_Raise', 3, 12, 15),
      e('Triceps_Pushdown_-_V-Bar_Attachment', 3, 12, 15),
    ],
  },
  // ───── Tracción ─────
  {
    category: 'traccion',
    variant: 'A',
    exercises: [
      e('Barbell_Deadlift', 3, 5, 6, 3),
      e('Wide-Grip_Lat_Pulldown', 3, 8, 10, 1),
      e('Seated_Cable_Rows', 3, 10, 12),
      e('Face_Pull', 3, 12, 15),
      e('EZ-Bar_Curl', 3, 8, 12),
    ],
  },
  {
    category: 'traccion',
    variant: 'B',
    exercises: [
      e('Chin-Up', 4, 6, 10, 1),
      e('Bent_Over_Two-Dumbbell_Row', 3, 8, 10, 1),
      e('Close-Grip_Front_Lat_Pulldown', 3, 10, 12),
      e('Dumbbell_Shrug', 3, 12, 15),
      e('Hammer_Curls', 3, 10, 12),
    ],
  },
  {
    category: 'traccion',
    variant: 'C',
    exercises: [
      e('Rack_Pulls', 3, 6, 8, 2),
      e('Leverage_Iso_Row', 3, 10, 12),
      e('Underhand_Cable_Pulldowns', 3, 10, 12),
      e('Reverse_Machine_Flyes', 3, 12, 15),
      e('Standing_Biceps_Cable_Curl', 3, 12, 15),
    ],
  },
  // ───── Brazos ─────
  {
    category: 'brazos',
    variant: 'A',
    exercises: [
      e('Close-Grip_Barbell_Bench_Press', 4, 6, 8, 1),
      e('Barbell_Curl', 4, 8, 10),
      e('EZ-Bar_Skullcrusher', 3, 10, 12),
      e('Incline_Dumbbell_Curl', 3, 10, 12),
      e('Triceps_Pushdown_-_Rope_Attachment', 3, 12, 15),
      e('Hammer_Curls', 3, 10, 12),
    ],
  },
  {
    category: 'brazos',
    variant: 'B',
    exercises: [
      e('Dips_-_Triceps_Version', 4, 8, 12),
      e('Preacher_Curl', 4, 8, 10),
      e('Cable_Rope_Overhead_Triceps_Extension', 3, 12, 15),
      e('Concentration_Curls', 3, 10, 12),
      e('Tricep_Dumbbell_Kickback', 3, 12, 15),
      e('Palms-Up_Dumbbell_Wrist_Curl_Over_A_Bench', 3, 12, 15),
    ],
  },
  {
    category: 'brazos',
    variant: 'C',
    exercises: [
      e('Machine_Triceps_Extension', 4, 10, 12),
      e('Machine_Preacher_Curls', 4, 10, 12),
      e('Reverse_Grip_Triceps_Pushdown', 3, 12, 15),
      e('High_Cable_Curls', 3, 12, 15),
      e('Standing_Dumbbell_Triceps_Extension', 3, 10, 12),
      e('Cable_Hammer_Curls_-_Rope_Attachment', 3, 12, 15),
    ],
  },
  // ───── Full body ─────
  {
    category: 'full_body',
    variant: 'A',
    exercises: [
      e('Barbell_Squat', 3, 6, 8, 2),
      e('Barbell_Bench_Press_-_Medium_Grip', 3, 6, 8, 2),
      e('Bent_Over_Barbell_Row', 3, 8, 10),
      e('Dumbbell_Shoulder_Press', 2, 10, 12),
      e('Romanian_Deadlift', 2, 10, 12),
      e('Plank', 2, 30, 60),
    ],
  },
  {
    category: 'full_body',
    variant: 'B',
    exercises: [
      e('Trap_Bar_Deadlift', 3, 5, 8, 2),
      e('Incline_Dumbbell_Press', 3, 8, 10, 1),
      e('Wide-Grip_Lat_Pulldown', 3, 10, 12),
      e('Goblet_Squat', 3, 10, 12),
      e('Side_Lateral_Raise', 2, 12, 15),
      e('Cable_Crunch', 2, 12, 15),
    ],
  },
  {
    category: 'full_body',
    variant: 'C',
    exercises: [
      e('Leg_Press', 3, 10, 12, 1),
      e('Machine_Bench_Press', 3, 8, 12, 1),
      e('Seated_Cable_Rows', 3, 10, 12),
      e('Lying_Leg_Curls', 2, 10, 12),
      e('Machine_Shoulder_Military_Press', 2, 10, 12),
      e('Hanging_Leg_Raise', 2, 10, 15),
    ],
  },
];

export function librarySessionName(s: Pick<LibrarySession, 'category' | 'variant'>) {
  return `${CATEGORY_LABEL[s.category]} ${s.variant}`;
}
