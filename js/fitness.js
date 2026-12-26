// Fitness: custom exercises, weekly routines, logged workouts and progress figures.
import * as store from './store.js';
import { uid, localISODate, parseLocalDate } from './util.js';
import { BUILT_IN, MUSCLES } from './exercises.js';

export const fitness = { custom: [], routines: [], workouts: [], loaded: false, settings: { unit: 'lb' } };

export async function loadFitness() {
  const [custom, routines, workouts, settings] = await Promise.all([
    store.records('exercise'), store.records('routine'), store.records('workout'), store.get('fitnessSettings', null)
  ]);
  fitness.custom = custom;
  fitness.routines = routines.sort((a, b) => a.name.localeCompare(b.name));
  fitness.workouts = workouts;
  fitness.settings = { ...fitness.settings, ...(settings || {}) };
  fitness.loaded = true;
}

export async function saveFitnessSettings(patch) {
  fitness.settings = { ...fitness.settings, ...patch };
  await store.set('fitnessSettings', fitness.settings);
}

// ---------- exercises ----------

export const allExercises = () => [...BUILT_IN, ...fitness.custom].sort((a, b) => a.name.localeCompare(b.name));
export const exerciseById = id => BUILT_IN.find(e => e.id === id) || fitness.custom.find(e => e.id === id) || null;
export const exerciseName = id => exerciseById(id)?.name || 'Removed exercise';

export function exercisesFor({ muscle = null, text = '' } = {}) {
  const w = text.trim().toLowerCase();
  return allExercises().filter(e =>
    (!muscle || e.primary.includes(muscle) || e.secondary.includes(muscle)) &&
    (!w || e.name.toLowerCase().includes(w) || e.equipment.toLowerCase().includes(w)))
    .sort((a, b) => muscle ? (b.primary.includes(muscle) - a.primary.includes(muscle)) || a.name.localeCompare(b.name) : 0);
}

export async function saveCustomExercise(e) {
  const record = { type: 'exercise', builtIn: false, kind: 'strength', secondary: [], steps: [], equipment: 'Body weight', ...e, id: e.id || uid(), name: e.name.trim() };
  await store.putRecord(record);
  const i = fitness.custom.findIndex(x => x.id === record.id);
  if (i >= 0) fitness.custom[i] = record; else fitness.custom.push(record);
  return record;
}

/** Where a custom exercise is used, for the delete confirmation. */
export const exerciseUse = id => ({
  routines: fitness.routines.filter(r => r.items.some(i => i.exerciseId === id)).length,
  workouts: fitness.workouts.filter(w => w.items.some(i => i.exerciseId === id)).length
});

/** Deletes a custom exercise. Logged workouts keep their sets; routines drop it. */
export async function deleteCustomExercise(id) {
  for (const r of fitness.routines.filter(r => r.items.some(i => i.exerciseId === id))) {
    await saveRoutine({ ...r, items: r.items.filter(i => i.exerciseId !== id) });
  }
  const ex = exerciseById(id);
  // Keep the name on old workouts so history still reads well.
  for (const w of fitness.workouts.filter(w => w.items.some(i => i.exerciseId === id))) {
    await saveWorkout({ ...w, items: w.items.map(i => i.exerciseId === id ? { ...i, name: ex?.name } : i) });
  }
  await store.deleteRecord(id);
  fitness.custom = fitness.custom.filter(e => e.id !== id);
}

// ---------- routines ----------

export function newRoutine() {
  return { id: uid(), type: 'routine', name: '', days: [], items: [], notes: '' };
}

export async function saveRoutine(r) {
  const record = { ...r, name: (r.name || '').trim() || 'My Routine', updated: new Date().toISOString() };
  await store.putRecord(record);
  const i = fitness.routines.findIndex(x => x.id === record.id);
  if (i >= 0) fitness.routines[i] = record; else fitness.routines.push(record);
  fitness.routines.sort((a, b) => a.name.localeCompare(b.name));
  return record;
}

export async function deleteRoutine(id) {
  await store.deleteRecord(id);
  fitness.routines = fitness.routines.filter(r => r.id !== id);
}

export const routinesOn = iso => fitness.routines.filter(r => r.days.includes(parseLocalDate(iso).getDay()));

export const routineMuscles = r => {
  const levels = {};
  for (const item of r.items) {
    const e = exerciseById(item.exerciseId);
    if (!e) continue;
    for (const m of e.secondary) levels[m] = Math.max(levels[m] || 0, 0.35);
    for (const m of e.primary) levels[m] = 1;
  }
  return levels;
};

// ---------- workouts ----------

export function startWorkout(routine = null, date = localISODate()) {
  return {
    id: uid(), type: 'workout', date, routineId: routine?.id || null, name: routine?.name || 'Workout',
    startedAt: new Date().toISOString(), finishedAt: null, notes: '',
    items: (routine?.items || []).map(i => ({
      exerciseId: i.exerciseId, restSec: i.restSec ?? null,
      sets: Array.from({ length: Math.max(1, i.sets || 3) }, () => ({ reps: i.reps ?? '', weight: i.weight ?? '', done: false }))
    }))
  };
}

const n = v => (v === '' || v == null || isNaN(Number(v))) ? null : Number(v);

export async function saveWorkout(w) {
  const record = {
    ...w,
    items: w.items.map(i => ({ ...i, sets: i.sets.map(s => ({ reps: n(s.reps), weight: n(s.weight), done: !!s.done })) })),
    updated: new Date().toISOString()
  };
  await store.putRecord(record);
  const i = fitness.workouts.findIndex(x => x.id === record.id);
  if (i >= 0) fitness.workouts[i] = record; else fitness.workouts.push(record);
  return record;
}

export async function deleteWorkout(id) {
  await store.deleteRecord(id);
  fitness.workouts = fitness.workouts.filter(w => w.id !== id);
}

export const workoutsOn = iso => fitness.workouts.filter(w => w.date === iso);
export const unfinished = () => fitness.workouts.filter(w => !w.finishedAt).sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0] || null;
export const finished = () => fitness.workouts.filter(w => w.finishedAt).sort((a, b) => b.date.localeCompare(a.date) || b.finishedAt.localeCompare(a.finishedAt));

/** Sets that count: marked done, or with reps filled in on a finished workout. */
const countedSets = (w, item) => item.sets.filter(s => s.done || (w.finishedAt && s.reps != null && s.reps > 0));

export function workoutSummary(w) {
  let sets = 0, volume = 0;
  const muscles = {};
  for (const item of w.items) {
    const done = countedSets(w, item);
    sets += done.length;
    for (const s of done) volume += (s.reps || 0) * (s.weight || 0);
    const e = exerciseById(item.exerciseId);
    if (e && done.length) {
      for (const m of e.primary) muscles[m] = (muscles[m] || 0) + done.length;
      for (const m of e.secondary) muscles[m] = (muscles[m] || 0) + done.length * 0.5;
    }
  }
  const minutes = w.finishedAt ? Math.max(1, Math.round((new Date(w.finishedAt) - new Date(w.startedAt)) / 60000)) : null;
  return { sets, volume: Math.round(volume), muscles, minutes, exercises: w.items.length };
}

/** The last finished session of an exercise before a workout, for "last time" hints. */
export function lastTime(exerciseId, beforeId = null) {
  for (const w of finished()) {
    if (w.id === beforeId) continue;
    const item = w.items.find(i => i.exerciseId === exerciseId);
    if (!item) continue;
    const sets = countedSets(w, item);
    if (sets.length) return { date: w.date, sets };
  }
  return null;
}

/** Best set per session for one exercise, oldest first (estimated one-rep max by the Epley formula). */
export function trend(exerciseId) {
  const points = [];
  for (const w of [...finished()].reverse()) {
    const item = w.items.find(i => i.exerciseId === exerciseId);
    if (!item) continue;
    const sets = countedSets(w, item);
    if (!sets.length) continue;
    const best = sets.reduce((a, s) => {
      const score = s.weight ? s.weight * (1 + (s.reps || 1) / 30) : (s.reps || 0);
      return score > a.score ? { score, s } : a;
    }, { score: -1, s: null });
    points.push({ date: w.date, weight: best.s.weight, reps: best.s.reps, oneRm: best.s.weight ? Math.round(best.score) : null, bodyweight: !best.s.weight });
  }
  return points;
}

/** Totals over the last `weeks` weeks (Sunday to Saturday), oldest first. */
export function weekly(weeks = 8) {
  const today = parseLocalDate(localISODate());
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay() - (weeks - 1) * 7);
  const out = Array.from({ length: weeks }, (_, i) => {
    const from = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i * 7);
    return { from: localISODate(from), workouts: 0, sets: 0, volume: 0, minutes: 0 };
  });
  for (const w of finished()) {
    const d = parseLocalDate(w.date);
    const idx = Math.floor((d - start) / (7 * 86400000));
    if (idx < 0 || idx >= weeks) continue;
    const s = workoutSummary(w);
    out[idx].workouts++; out[idx].sets += s.sets; out[idx].volume += s.volume; out[idx].minutes += s.minutes || 0;
  }
  return out;
}

/** Muscle work over the last seven days, scaled 0..1 for the anatomy heat map. */
export function musclesThisWeek() {
  const today = localISODate();
  const weekAgo = localISODate(new Date(parseLocalDate(today).getTime() - 6 * 86400000));
  const totals = {};
  for (const w of finished().filter(w => w.date >= weekAgo && w.date <= today)) {
    for (const [m, v] of Object.entries(workoutSummary(w).muscles)) totals[m] = (totals[m] || 0) + v;
  }
  const max = Math.max(1, ...Object.values(totals));
  return { levels: Object.fromEntries(Object.entries(totals).map(([m, v]) => [m, Math.max(0.2, v / max)])), totals };
}

/** Days in a row (ending today or yesterday) with a finished workout. */
export function streak() {
  const days = new Set(finished().map(w => w.date));
  let d = parseLocalDate(localISODate());
  if (!days.has(localISODate(d))) d = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
  let n = 0;
  while (days.has(localISODate(d))) { n++; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1); }
  return n;
}

export { MUSCLES };
