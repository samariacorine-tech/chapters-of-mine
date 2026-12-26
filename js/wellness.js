// Wellness: periods, daily logs (mood, energy, symptoms, flow, notes) and cycle estimates.
// Estimates are averages of past cycles. They are never medical advice or birth control.
import * as store from './store.js';
import { uid, localISODate, parseLocalDate, daysBetween } from './util.js';

export const SYMPTOMS = ['Cramps', 'Headache', 'Bloating', 'Back pain', 'Tender breasts', 'Acne', 'Fatigue', 'Cravings',
  'Nausea', 'Trouble sleeping', 'Mood swings', 'Spotting'];
export const FLOWS = { none: 'None', spotting: 'Spotting', light: 'Light', medium: 'Medium', heavy: 'Heavy' };
export const MOODS = {
  great: { name: 'Great', face: '\u{1F604}' }, good: { name: 'Good', face: '\u{1F642}' }, okay: { name: 'Okay', face: '\u{1F610}' },
  low: { name: 'Low', face: '\u{1F614}' }, anxious: { name: 'Anxious', face: '\u{1F61F}' }, irritable: { name: 'Irritable', face: '\u{1F620}' }
};
export const ENERGY = { 1: 'Very low', 2: 'Low', 3: 'Steady', 4: 'Good', 5: 'High' };

const DEFAULT_CYCLE = 28;
const DEFAULT_PERIOD = 5;

export const wellness = {
  periods: [], logs: [], loaded: false,
  settings: { showOnCalendar: true, showOnHome: false }
};

export async function loadWellness() {
  const [periods, logs, settings] = await Promise.all([store.records('period'), store.records('wellness'), store.get('wellnessSettings', null)]);
  wellness.periods = periods.sort((a, b) => a.start.localeCompare(b.start));
  wellness.logs = logs;
  wellness.settings = { ...wellness.settings, ...(settings || {}) };
  wellness.loaded = true;
}

export async function saveWellnessSettings(patch) {
  wellness.settings = { ...wellness.settings, ...patch };
  await store.set('wellnessSettings', wellness.settings);
}

// ---------- daily logs ----------

export const logOn = iso => wellness.logs.find(l => l.date === iso) || null;
export const emptyLog = iso => ({ id: `wellness-${iso}`, type: 'wellness', date: iso, mood: null, energy: null, symptoms: [], flow: 'none', notes: '' });
const isEmpty = l => !l.mood && !l.energy && !l.symptoms.length && (l.flow || 'none') === 'none' && !l.notes.trim();

/** Saves a day's log, or removes it when everything was cleared. */
export async function saveLog(log) {
  const record = { ...log, updated: new Date().toISOString() };
  if (isEmpty(record)) {
    await store.deleteRecord(record.id);
    wellness.logs = wellness.logs.filter(l => l.id !== record.id);
    return null;
  }
  await store.putRecord(record);
  const i = wellness.logs.findIndex(l => l.id === record.id);
  if (i >= 0) wellness.logs[i] = record; else wellness.logs.push(record);
  return record;
}

export async function deleteLog(iso) {
  await store.deleteRecord(`wellness-${iso}`);
  wellness.logs = wellness.logs.filter(l => l.date !== iso);
}

// ---------- periods ----------

export const openPeriod = () => wellness.periods.find(p => !p.end) || null;

export async function savePeriod(p) {
  const record = { type: 'period', notes: '', ...p, id: p.id || uid(), updated: new Date().toISOString() };
  if (record.end && record.end < record.start) record.end = record.start;
  await store.putRecord(record);
  const i = wellness.periods.findIndex(x => x.id === record.id);
  if (i >= 0) wellness.periods[i] = record; else wellness.periods.push(record);
  wellness.periods.sort((a, b) => a.start.localeCompare(b.start));
  return record;
}

export async function deletePeriod(id) {
  await store.deleteRecord(id);
  wellness.periods = wellness.periods.filter(p => p.id !== id);
}

/** A period overlapping another is a likely mistake; this finds it. */
export function overlapping(p) {
  const end = p.end || p.start;
  return wellness.periods.find(x => x.id !== p.id && x.start <= end && (x.end || x.start) >= p.start) || null;
}

/** The period covering a date (an open period counts up to today). */
export function periodOn(iso) {
  const today = localISODate();
  return wellness.periods.find(p => iso >= p.start && iso <= (p.end || (p.start > today ? p.start : today))) || null;
}

// ---------- estimates ----------

const addDaysISO = (iso, n) => { const d = parseLocalDate(iso); d.setDate(d.getDate() + n); return localISODate(d); };
const avg = list => list.reduce((a, b) => a + b, 0) / list.length;

/**
 * Averages from the last six cycles. Cycles shorter than 15 or longer than 60 days are left out,
 * since they are usually a missed or doubled entry.
 */
export function stats() {
  const starts = wellness.periods.map(p => p.start);
  const cycles = [];
  for (let i = 1; i < starts.length; i++) {
    const len = daysBetween(parseLocalDate(starts[i - 1]), parseLocalDate(starts[i]));
    if (len >= 15 && len <= 60) cycles.push(len);
  }
  const recent = cycles.slice(-6);
  const lengths = wellness.periods.filter(p => p.end).map(p => daysBetween(parseLocalDate(p.start), parseLocalDate(p.end)) + 1).slice(-6);
  const cycleLength = recent.length ? Math.round(avg(recent)) : DEFAULT_CYCLE;
  const periodLength = lengths.length ? Math.round(avg(lengths)) : DEFAULT_PERIOD;
  const spread = recent.length >= 3 ? Math.max(...recent) - Math.min(...recent) : null;
  return {
    cycleLength, periodLength, cyclesCounted: recent.length, spread,
    basedOnHistory: recent.length > 0,
    regular: spread == null ? null : spread <= 7
  };
}

/** Where today falls, and the estimated next period and fertile window. */
export function cycleNow(today = localISODate()) {
  const past = wellness.periods.filter(p => p.start <= today);
  if (!past.length) return null;
  const last = past[past.length - 1];
  const s = stats();
  const day = daysBetween(parseLocalDate(last.start), parseLocalDate(today)) + 1;
  let nextStart = addDaysISO(last.start, s.cycleLength);
  // If the estimate has passed with no new period logged, say it is late rather than moving it.
  const late = nextStart < today ? daysBetween(parseLocalDate(nextStart), parseLocalDate(today)) : 0;
  const ovulation = addDaysISO(nextStart, -14);
  return {
    last, day, stats: s, late,
    nextStart, nextEnd: addDaysISO(nextStart, s.periodLength - 1),
    daysUntil: daysBetween(parseLocalDate(today), parseLocalDate(nextStart)),
    fertileStart: addDaysISO(ovulation, -5), fertileEnd: addDaysISO(ovulation, 1), ovulation,
    inPeriod: !!periodOn(today)
  };
}

/** Estimated period days in a range, for the calendar (up to three cycles ahead). */
export function estimatedDays(fromIso, toIso) {
  const now = cycleNow();
  if (!now) return new Set();
  const out = new Set();
  const s = now.stats;
  let start = now.nextStart;
  for (let k = 0; k < 3; k++) {
    for (let i = 0; i < s.periodLength; i++) {
      const iso = addDaysISO(start, i);
      if (iso >= fromIso && iso <= toIso && iso > localISODate() && !periodOn(iso)) out.add(iso);
    }
    start = addDaysISO(start, s.cycleLength);
  }
  return out;
}

/** The finished cycles, newest first: start, period length and cycle length. */
export function history() {
  const out = [];
  wellness.periods.forEach((p, i) => {
    const next = wellness.periods[i + 1];
    out.push({
      period: p,
      periodLength: p.end ? daysBetween(parseLocalDate(p.start), parseLocalDate(p.end)) + 1 : null,
      cycleLength: next ? daysBetween(parseLocalDate(p.start), parseLocalDate(next.start)) : null
    });
  });
  return out.reverse();
}

export { addDaysISO };
