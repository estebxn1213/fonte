import { addWeeks, monday, DAY } from './aggregate';
import type { Dataset, Group, Template, Workout } from './types';
/** Invented person, invented sessions. Exercise names, main and assisting muscles are those of the Hevy exercise library. */
type Row = [id: string, en: string, fr: string, p: Group, s: Group[], kg: number, reps: number];
export const LIBRARY: Row[] = [
  ['bench', 'Bench Press (Barbell)', 'Développé couché (Barre)', 'chest', ['triceps', 'shoulders'], 62.5, 8],
  ['incline', 'Incline Bench Press (Dumbbell)', 'Développé couché incliné (Haltère)', 'chest', ['triceps', 'shoulders'], 22, 10],
  ['fly', 'Butterfly (Pec Deck)', 'Butterfly (Pec Deck)', 'chest', [], 45, 12],
  ['ohp', 'Shoulder Press (Dumbbell)', 'Développé épaules (Haltère)', 'shoulders', ['triceps'], 18, 10],
  ['lateral', 'Lateral Raise (Dumbbell)', 'Élévation latérale (Haltère)', 'shoulders', [], 9, 15],
  ['facepull', 'Face Pull', 'Face pull', 'shoulders', ['biceps'], 22, 15],
  ['pulldown', 'Lat Pulldown (Cable)', 'Tirage poitrine (Poulie)', 'lats', ['upper_back', 'biceps', 'forearms'], 55, 10],
  ['pullup', 'Pull Up', 'Tractions', 'lats', ['upper_back', 'biceps', 'forearms'], 0, 8],
  ['row', 'Seated Cable Row - V Grip (Cable)', 'Tirage assis prise en V (Poulie)', 'upper_back', ['lats', 'biceps', 'forearms'], 52, 10],
  ['shrug', 'Shrug (Dumbbell)', 'Shrug (Haltère)', 'traps', ['neck'], 28, 12],
  ['curl', 'Bicep Curl (Dumbbell)', 'Curl biceps (Haltère)', 'biceps', [], 13, 10],
  ['hammer', 'Hammer Curl (Dumbbell)', 'Curl marteau (Haltère)', 'biceps', ['forearms'], 14, 10],
  ['pushdown', 'Triceps Pushdown', 'Extension triceps (Poulie)', 'triceps', [], 25, 12],
  ['skull', 'Skullcrusher (Barbell)', 'Skullcrusher (Barre)', 'triceps', [], 25, 10],
  ['wrist', 'Seated Palms Up Wrist Curl', 'Curl poignets assis, paumes vers le haut', 'forearms', [], 10, 15],
  ['crunch', 'Cable Crunch', 'Crunch (Poulie)', 'abdominals', [], 30, 15],
  ['legraise', 'Hanging Leg Raise', 'Relevé de jambes suspendu', 'abdominals', ['forearms'], 0, 12],
  ['squat', 'Squat (Barbell)', 'Squat (Barre)', 'quadriceps', ['hamstrings', 'glutes'], 70, 8],
  ['legpress', 'Leg Press (Machine)', 'Presse à cuisses (Machine)', 'quadriceps', ['glutes', 'hamstrings'], 120, 12],
  ['legext', 'Leg Extension (Machine)', 'Extension jambes (Machine)', 'quadriceps', [], 45, 12],
  ['rdl', 'Romanian Deadlift (Barbell)', 'Soulevé de terre roumain (Barre)', 'hamstrings', ['glutes', 'lower_back', 'upper_back', 'lats'], 65, 10],
  ['legcurl', 'Seated Leg Curl (Machine)', 'Leg curl assis (Machine)', 'hamstrings', ['calves'], 40, 12],
  ['thrust', 'Hip Thrust (Barbell)', 'Hip thrust (Barre)', 'glutes', ['hamstrings', 'quadriceps', 'adductors'], 80, 10],
  ['calf', 'Standing Calf Raise (Machine)', 'Extension mollets debout (Machine)', 'calves', [], 60, 15],
  ['backext', 'Back Extension (Machine)', 'Extension du dos (Machine)', 'lower_back', [], 45, 12],
  ['abd', 'Hip Abduction (Machine)', 'Abduction hanches (Machine)', 'abductors', [], 45, 15],
  ['add', 'Hip Adduction (Machine)', 'Adduction hanches (Machine)', 'adductors', [], 45, 15],
  ['neck', 'Lying Neck Curls (Weighted)', 'Flexion du cou allongé (Lesté)', 'neck', [], 5, 15],
];
/** A balanced week: about the same number of sets for every muscle, except three that lag a little (abs, lower back, calves). */
const DAYS: [title: string, weekday: number, ex: [string, number][]][] = [
  ['upper', 0, [['bench', 4], ['row', 3], ['ohp', 3], ['shrug', 5], ['pushdown', 3], ['curl', 2]]],
  ['lower', 1, [['squat', 4], ['rdl', 3], ['add', 4], ['abd', 3], ['calf', 4], ['legraise', 3]]],
  ['upper', 3, [['incline', 3], ['pulldown', 4], ['lateral', 4], ['shrug', 5], ['skull', 3], ['wrist', 2]]],
  ['lower', 4, [['thrust', 5], ['legpress', 4], ['legcurl', 3], ['add', 4], ['abd', 4], ['backext', 4]]],
  ['full', 5, [['fly', 4], ['pullup', 3], ['row', 3], ['legext', 2], ['abd', 4], ['hammer', 3], ['crunch', 2]]],
];
/** The year before: mostly chest and arms, legs once in a while. The periods must not all look the same. */
const BEFORE: typeof DAYS = [
  ['upper', 0, [['bench', 5], ['incline', 3], ['fly', 3], ['ohp', 3], ['pushdown', 3]]],
  ['upper', 2, [['pulldown', 4], ['row', 3], ['curl', 4], ['hammer', 3], ['shrug', 2]]],
  ['upper', 4, [['bench', 4], ['lateral', 4], ['skull', 3], ['curl', 3], ['crunch', 2]]],
  ['lower', 5, [['squat', 2], ['legcurl', 2], ['calf', 2]]],
];
/** Yearly progress of each lift. The bench stalls on purpose: the strength chart needs something to find. */
const GAIN: Record<string, number> = { bench: 0, incline: 0.02, fly: 0.01, squat: 0.34, legpress: 0.3, thrust: 0.36, rdl: 0.3, pulldown: 0.26, row: 0.2, curl: 0.05, hammer: 0.08, lateral: 0.12, ohp: 0.1, pushdown: 0.24, skull: 0.2, calf: 0.1 };
const TITLE: Record<string, [string, string]> = { upper: ['Upper body', 'Haut du corps'], lower: ['Lower body', 'Bas du corps'], full: ['Full body', 'Corps entier'] };
const LAG = new Set(['calf', 'legraise', 'backext', 'crunch']);
/** Each quarter puts a little more on one area, so the curves and the comparison have something to show. */
const FOCUS = [['squat', 'thrust', 'legcurl', 'add'], ['curl', 'lateral', 'legpress', 'abd'], ['pulldown', 'row', 'pullup', 'shrug'], ['bench', 'fly', 'incline', 'skull']];
export function demo(lang: 'en' | 'fr' = 'en', now = Date.now()): Dataset {
  let seed = 20261; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const L = new Map(LIBRARY.map(r => [r[0], r])), workouts: Workout[] = [], m0 = addWeeks(monday(now), -51);
  const some = (id: string, sets: number, kg: number | null) => { const r = L.get(id)!; return { tid: id, name: lang === 'fr' ? r[2] : r[1], sets: Array.from({ length: sets }, (_, i) => ({ kg, reps: Math.max(4, Math.round(r[6] + 1 - i + rnd() * 1.5)), sec: null })) }; };
  const add = (id: string, d: Date, title: string, ex: ReturnType<typeof some>[], pace: number) => workouts.push({ id, t: d.getTime(), title: TITLE[title][lang === 'fr' ? 1 : 0], ex, min: Math.round(5 + ex.reduce((s, e) => s + e.sets.length, 0) * (2.7 + (pace % 5) * 0.1)) });
  for (let w = 0; w < 52; w++) {
    if (w === 20 || w === 33) continue;
    for (const [title, day, list] of BEFORE) {
      const d = new Date(addWeeks(m0, w - 52)); d.setDate(d.getDate() + day); d.setHours(17 + Math.floor(rnd() * 3), Math.floor(rnd() * 60)); if (rnd() > (title === 'lower' ? 0.45 : 0.85)) continue;
      add(`demo-b${w}-${day}`, d, title, list.map(([id, n]) => { const kg = L.get(id)![5]; return some(id, n, kg ? Math.round((kg * (0.8 + 0.18 * (w / 51)) * (0.97 + rnd() * 0.05)) / 0.5) * 0.5 : null); }), w * 7 + day * 3);
    }
  }
  seed = 20261; // the last twelve months do not depend on the year before
  for (let w = 0; w < 52; w++) {
    if (w === 9 || w === 31 || w === 32) continue; // one flu, two weeks of holidays
    const peak = w === 44, light = w < 46 && w % 8 === 7, keep = peak || w > 46 ? 1 : w < 10 ? 0.72 : 0.9;
    for (const [title, day, list] of DAYS) {
      const skip = rnd() > keep, d = new Date(addWeeks(m0, w)); d.setDate(d.getDate() + day); d.setHours(17 + Math.floor(rnd() * 3), Math.floor(rnd() * 60)); if (skip || d.getTime() > now) continue;
      // the lagging muscles are the ones that get skipped at the end of a session, this week again
      const ex = list.filter(([id]) => { const q = rnd(); return LAG.has(id) ? now - d.getTime() > 3 * DAY && q > 0.1 : peak || q > 0.03; }).map(([id, n]) => {
        const r = L.get(id)!, prog = 1 + (GAIN[id] ?? 0.18) * (w / 51), more = !light && FOCUS[Math.min(3, Math.floor(w / 13))].includes(id) ? 2 : 0, sets = Math.max(2, n + more + (peak && !LAG.has(id) ? 1 : 0) - (light ? 1 : 0) - (rnd() > 0.92 ? 1 : 0)), kg = r[5] ? Math.round((r[5] * prog * (0.97 + rnd() * 0.05)) / 0.5) * 0.5 : null;
        return some(id, sets, kg);
      });
      add(`demo-${w}-${day}`, d, title, ex, w * 7 + day * 3);
    }
  }
  const templates: Record<string, Template> = {}; for (const r of LIBRARY) templates[r[0]] = { name: lang === 'fr' ? r[2] : r[1], p: r[3], s: r[4], type: 'weight_reps' };
  return { demo: true, user: null, unit: 'kg', workouts: workouts.sort((a, b) => b.t - a.t), templates, warmups: 0, unmatched: 0 };
}
export { DAY };
