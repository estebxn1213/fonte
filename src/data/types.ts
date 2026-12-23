export const GROUPS = ['chest', 'shoulders', 'biceps', 'triceps', 'forearms', 'lats', 'upper_back', 'traps', 'lower_back', 'abdominals', 'glutes', 'abductors', 'adductors', 'quadriceps', 'hamstrings', 'calves', 'neck'] as const;
export type Group = (typeof GROUPS)[number];
export const isGroup = (g: unknown): g is Group => (GROUPS as readonly string[]).includes(g as string);
export const LEGS: Group[] = ['quadriceps', 'hamstrings', 'glutes', 'calves', 'adductors', 'abductors'];
export interface SetEntry { kg: number | null; reps: number | null; sec: number | null }
export interface ExerciseEntry { tid: string; name: string; sets: SetEntry[] }
export interface Workout { id: string; t: number; title: string; ex: ExerciseEntry[] }
export interface Template { name: string; p: Group | null; s: Group[]; type?: string }
export interface Dataset { demo: boolean; user: string | null; unit: 'kg' | 'lbs'; workouts: Workout[]; templates: Record<string, Template>; warmups: number; unmatched: number }
