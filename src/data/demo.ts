import { addWeeks, monday, DAY } from './aggregate';
import type { Dataset, Group, Template, Workout } from './types';
/** Invented person, invented sessions. Exercise names and muscle groups follow the public Hevy exercise library. */
type Row = [id: string, en: string, fr: string, p: Group, s: Group[], kg: number, reps: number];
export const LIBRARY: Row[] = [
  ['bench', 'Bench Press (Barbell)', 'Développé couché (Barre)', 'chest', ['triceps'], 62.5, 8],
  ['incline', 'Incline Bench Press (Dumbbell)', 'Développé couché incliné (Haltère)', 'chest', ['shoulders', 'triceps'], 22, 10],
  ['fly', 'Butterfly (Pec Deck)', 'Butterfly (Pec Deck)', 'chest', [], 45, 12],
  ['ohp', 'Shoulder Press (Dumbbell)', 'Développé épaules (Haltère)', 'shoulders', ['triceps'], 18, 10],
  ['lateral', 'Lateral Raise (Dumbbell)', 'Élévation latérale (Haltère)', 'shoulders', [], 9, 15],
  ['facepull', 'Face Pull', 'Face pull', 'shoulders', ['biceps'], 22, 15],
  ['pulldown', 'Lat Pulldown (Cable)', 'Tirage poitrine (Poulie)', 'lats', ['upper_back', 'biceps'], 55, 10],
  ['pullup', 'Pull Up', 'Tractions', 'lats', ['biceps', 'upper_back'], 0, 8],
  ['row', 'Seated Cable Row - V Grip (Cable)', 'Tirage assis prise en V (Poulie)', 'upper_back', ['lats', 'biceps'], 52, 10],
  ['shrug', 'Shrug (Dumbbell)', 'Shrug (Haltère)', 'traps', ['forearms'], 28, 12],
  ['curl', 'Bicep Curl (Dumbbell)', 'Curl biceps (Haltère)', 'biceps', ['forearms'], 13, 10],
  ['hammer', 'Hammer Curl (Dumbbell)', 'Curl marteau (Haltère)', 'biceps', ['forearms'], 14, 10],
  ['pushdown', 'Triceps Pushdown', 'Extension triceps (Poulie)', 'triceps', [], 25, 12],
  ['skull', 'Skullcrusher (Barbell)', 'Skullcrusher (Barre)', 'triceps', [], 25, 10],
  ['wrist', 'Seated Wrist Curl (Dumbbell)', 'Curl poignets assis (Haltère)', 'forearms', [], 10, 15],
  ['crunch', 'Cable Crunch', 'Crunch (Poulie)', 'abdominals', [], 30, 15],
  ['legraise', 'Hanging Leg Raise', 'Relevé de jambes suspendu', 'abdominals', [], 0, 12],
  ['squat', 'Squat (Barbell)', 'Squat (Barre)', 'quadriceps', ['glutes', 'hamstrings', 'lower_back'], 70, 8],
  ['legpress', 'Leg Press (Machine)', 'Presse à cuisses (Machine)', 'quadriceps', ['glutes', 'hamstrings'], 120, 12],
  ['legext', 'Leg Extension (Machine)', 'Extension jambes (Machine)', 'quadriceps', [], 45, 12],
  ['rdl', 'Romanian Deadlift (Barbell)', 'Soulevé de terre roumain (Barre)', 'hamstrings', ['glutes', 'lower_back'], 65, 10],
  ['legcurl', 'Seated Leg Curl (Machine)', 'Leg curl assis (Machine)', 'hamstrings', [], 40, 12],
  ['thrust', 'Hip Thrust (Barbell)', 'Hip thrust (Barre)', 'glutes', ['hamstrings', 'quadriceps'], 80, 10],
  ['calf', 'Standing Calf Raise (Machine)', 'Extension mollets debout (Machine)', 'calves', [], 60, 15],
  ['backext', 'Back Extension (Hyperextension)', 'Extension du dos (Hyperextension)', 'lower_back', ['glutes', 'hamstrings'], 10, 12],
  ['abd', 'Hip Abduction (Machine)', 'Abduction hanches (Machine)', 'abductors', [], 45, 15],
  ['add', 'Hip Adduction (Machine)', 'Adduction hanches (Machine)', 'adductors', [], 45, 15],
];
const DAYS: Record<string, [string, number][]> = {
  push: [['bench', 4], ['incline', 4], ['fly', 4], ['ohp', 2], ['lateral', 3], ['pushdown', 3]],
  pull: [['pulldown', 4], ['row', 4], ['pullup', 3], ['facepull', 2], ['curl', 3], ['hammer', 3]],
  upper: [['bench', 3], ['row', 3], ['lateral', 2], ['curl', 3], ['skull', 3], ['crunch', 3], ['shrug', 2]],
  legs: [['squat', 3], ['legext', 3], ['legcurl', 3], ['calf', 3], ['thrust', 2], ['backext', 2]],
};
export function demo(lang: 'en' | 'fr' = 'en', now = Date.now()): Dataset {
  let seed = 20261; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const L = new Map(LIBRARY.map(r => [r[0], r])), workouts: Workout[] = [], m0 = addWeeks(monday(now), -51);
  for (let w = 0; w < 52; w++) {
    if (w === 8 || w === 31 || w === 32) continue; // holidays and one flu
    const plan: [string, number][] = [['push', 0], ['pull', 1], ['upper', 3], ['push', 4], ['pull', 5]]; if (w % 3 !== 1) plan.splice(2, 0, ['legs', 2]);
    const peak = w === 44, keep = peak ? 1 : w > 48 ? 0.92 : 0.62 + 0.22 * Math.sin(w / 5);
    for (const [k, day] of plan) {
      if (rnd() > keep) continue; const d = new Date(addWeeks(m0, w)); d.setDate(d.getDate() + day); d.setHours(17 + Math.floor(rnd() * 3), Math.floor(rnd() * 60)); if (d.getTime() > now) continue;
      const ex = DAYS[k].filter(() => peak || rnd() > 0.12).map(([id, n]) => {
        const r = L.get(id)!, prog = 1 + 0.18 * (w / 51), sets = Math.max(2, n + (peak ? 1 : 0) - (rnd() > 0.8 ? 1 : 0)), kg = r[5] ? Math.round((r[5] * prog * (0.97 + rnd() * 0.05)) / 0.5) * 0.5 : null;
        return { tid: id, name: lang === 'fr' ? r[2] : r[1], sets: Array.from({ length: sets }, (_, i) => ({ kg, reps: Math.max(4, Math.round(r[6] + 1 - i + rnd() * 1.5)), sec: null })) };
      });
      workouts.push({ id: `demo-${w}-${day}`, t: d.getTime(), title: k, ex });
    }
  }
  const templates: Record<string, Template> = {}; for (const r of LIBRARY) templates[r[0]] = { name: lang === 'fr' ? r[2] : r[1], p: r[3], s: r[4], type: 'weight_reps' };
  return { demo: true, user: null, unit: 'kg', workouts: workouts.sort((a, b) => b.t - a.t), templates, warmups: 0, unmatched: 0 };
}
export { DAY };
