// Calendar records: events, categories, recurrence and reminders.
// Dates are kept as local "YYYY-MM-DD" strings and times as "HH:MM", so an event
// never shifts day when the device changes time zone.
import * as store from './store.js';
import { uid, localISODate, parseLocalDate } from './util.js';

export const KINDS = {
  appointment: { name: 'Appointment', icon: 'clock' },
  birthday:    { name: 'Birthday',    icon: 'gift' },
  anniversary: { name: 'Anniversary', icon: 'heart' },
  reminder:    { name: 'Reminder',    icon: 'bell' },
  deadline:    { name: 'Deadline',    icon: 'flag' }
};

export const REPEATS = {
  none:     { name: 'Does not repeat' },
  daily:    { name: 'Every day',     freq: 'daily',   interval: 1 },
  weekdays: { name: 'Every weekday (Mon to Fri)', freq: 'weekly', interval: 1, days: [1, 2, 3, 4, 5] },
  weekly:   { name: 'Every week',    freq: 'weekly',  interval: 1 },
  biweekly: { name: 'Every 2 weeks', freq: 'weekly',  interval: 2 },
  monthly:  { name: 'Every month',   freq: 'monthly', interval: 1 },
  yearly:   { name: 'Every year',    freq: 'yearly',  interval: 1 }
};

/** Minutes before the start. For all-day events, the alert is relative to 9:00 AM that day. */
export const ALERTS = {
  none: { name: 'No alert', minutes: null },
  0: { name: 'At the time', minutes: 0 },
  10: { name: '10 minutes before', minutes: 10 },
  30: { name: '30 minutes before', minutes: 30 },
  60: { name: '1 hour before', minutes: 60 },
  1440: { name: '1 day before', minutes: 1440 },
  2880: { name: '2 days before', minutes: 2880 },
  10080: { name: '1 week before', minutes: 10080 }
};

export const CATEGORY_COLORS = ['#B8955A', '#A0522D', '#7E8452', '#5F7A8C', '#8C5A7A', '#C2477A', '#2F5BA8', '#4F9890', '#6E6250', '#B5562F'];

const DEFAULT_CATEGORIES = [
  ['Personal', '#B8955A'], ['Work', '#5F7A8C'], ['Family', '#A0522D'],
  ['Health', '#4F9890'], ['Church', '#8C5A7A'], ['Special Dates', '#C2477A']
];

export const cal = { events: [], categories: [], loaded: false };

export async function loadCalendar() {
  const [events, categories] = await Promise.all([store.records('event'), store.records('category')]);
  cal.events = events.map(normalizeEvent);
  cal.categories = categories.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  if (!cal.categories.length && !(await store.get('categoriesSeeded', false))) {
    // First run: a starter set of categories. They can be renamed, recolored or deleted.
    cal.categories = DEFAULT_CATEGORIES.map(([name, color], order) => ({ id: `cat-default-${order}`, type: 'category', name, color, order }));
    for (const c of cal.categories) await store.putRecord(c);
    await store.set('categoriesSeeded', true);
  }
  cal.loaded = true;
}

export function newEvent(date = localISODate(), kind = 'appointment') {
  const special = kind === 'birthday' || kind === 'anniversary';
  return normalizeEvent({
    id: uid(), type: 'event', title: '', kind,
    categoryId: special ? (cal.categories.find(c => c.name === 'Special Dates')?.id || null) : (cal.categories[0]?.id || null),
    date, allDay: kind !== 'appointment', start: '09:00', end: '10:00',
    repeat: special ? 'yearly' : 'none', until: null,
    alert: special ? '1440' : 'none', location: '', notes: '',
    attachments: [], exceptions: [], done: []
  });
}

function normalizeEvent(e) {
  return {
    kind: 'appointment', allDay: false, start: '09:00', end: '10:00', repeat: 'none', until: null,
    alert: 'none', location: '', notes: '', attachments: [], exceptions: [], done: [], categoryId: null,
    ...e,
    alert: e.alert == null ? 'none' : String(e.alert)
  };
}

export const categoryOf = e => cal.categories.find(c => c.id === e.categoryId) || null;
export const colorOf = e => categoryOf(e)?.color || '#9A8B7A';

export async function saveEvent(e) {
  const now = new Date().toISOString();
  const record = normalizeEvent({ ...e, title: (e.title || '').trim(), created: e.created || now, updated: now });
  if (record.end < record.start && !record.allDay) record.end = record.start;
  await store.putRecord(record);
  const i = cal.events.findIndex(x => x.id === record.id);
  if (i >= 0) cal.events[i] = record; else cal.events.push(record);
  return record;
}

/** Deletes an event and its attached files. */
export async function deleteEvent(id) {
  const e = cal.events.find(x => x.id === id);
  await store.deleteRecord(id);
  for (const a of e?.attachments || []) if (!a.fromFiles) await store.deleteBlob(a.id).catch(() => {});
  cal.events = cal.events.filter(x => x.id !== id);
}

/** Removes one date from a repeating event. */
export async function skipOccurrence(id, date) {
  const e = cal.events.find(x => x.id === id);
  if (!e) return;
  await saveEvent({ ...e, exceptions: [...new Set([...e.exceptions, date])] });
}

/** Ticks a reminder or deadline off for one date. */
export async function toggleDone(id, date) {
  const e = cal.events.find(x => x.id === id);
  if (!e) return;
  const done = e.done.includes(date) ? e.done.filter(d => d !== date) : [...e.done, date];
  await saveEvent({ ...e, done });
}

export async function saveCategory(c) {
  const record = { type: 'category', order: cal.categories.length, ...c, name: (c.name || '').trim() || 'Untitled' };
  await store.putRecord(record);
  const i = cal.categories.findIndex(x => x.id === record.id);
  if (i >= 0) cal.categories[i] = record; else cal.categories.push(record);
  return record;
}

/** Deletes a category. Its events are kept and simply lose the category. */
export async function deleteCategory(id) {
  for (const e of cal.events.filter(x => x.categoryId === id)) await saveEvent({ ...e, categoryId: null });
  await store.deleteRecord(id);
  cal.categories = cal.categories.filter(c => c.id !== id);
}

// ---------- Recurrence ----------

const daysInMonth = (y, m) => new Date(y, m + 1, 0).getDate();
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** True when a repeating event falls on `day` (a local Date at midnight). */
function occursOn(e, day) {
  const start = parseLocalDate(e.date);
  if (day < start) return false;
  if (e.until && day > parseLocalDate(e.until)) return false;
  const rule = REPEATS[e.repeat] || REPEATS.none;
  const iso = localISODate(day);
  if (e.exceptions.includes(iso)) return false;
  if (!rule.freq) return iso === e.date;
  const interval = rule.interval || 1;
  switch (rule.freq) {
    case 'daily':
      return Math.round((day - start) / 86400000) % interval === 0;
    case 'weekly': {
      const days = rule.days || [start.getDay()];
      if (!days.includes(day.getDay())) return false;
      const weekOf = d => addDays(d, -d.getDay());
      const weeks = Math.round((weekOf(day) - weekOf(start)) / (7 * 86400000));
      return weeks % interval === 0;
    }
    case 'monthly': {
      const months = (day.getFullYear() - start.getFullYear()) * 12 + day.getMonth() - start.getMonth();
      if (months % interval !== 0) return false;
      // The 31st lands on the last day of shorter months.
      return day.getDate() === Math.min(start.getDate(), daysInMonth(day.getFullYear(), day.getMonth()));
    }
    case 'yearly': {
      if (day.getMonth() !== start.getMonth()) return false;
      // February 29 lands on February 28 in other years.
      return day.getDate() === Math.min(start.getDate(), daysInMonth(day.getFullYear(), day.getMonth()));
    }
  }
  return false;
}

const toMinutes = hhmm => { const [h, m] = String(hhmm || '0:0').split(':').map(Number); return h * 60 + (m || 0); };

/**
 * Every occurrence between two local dates (inclusive), sorted: all-day first, then by time.
 * Each item: { event, date: 'YYYY-MM-DD', day: Date, startMin, endMin, done }
 */
export function occurrences(from, to, { categories = null } = {}) {
  const out = [];
  const first = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const last = new Date(to.getFullYear(), to.getMonth(), to.getDate());
  for (const e of cal.events) {
    if (categories && !categories.has(e.categoryId || 'none')) continue;
    if ((REPEATS[e.repeat] || REPEATS.none).freq) {
      for (let d = first; d <= last; d = addDays(d, 1)) if (occursOn(e, d)) out.push(item(e, d));
    } else {
      const d = parseLocalDate(e.date);
      if (d >= first && d <= last && !e.exceptions.includes(e.date)) out.push(item(e, d));
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || (b.event.allDay - a.event.allDay) || a.startMin - b.startMin || a.event.title.localeCompare(b.event.title));
}

function item(event, day) {
  const date = localISODate(day);
  return {
    event, date, day,
    startMin: event.allDay ? -1 : toMinutes(event.start),
    endMin: event.allDay ? 24 * 60 : Math.max(toMinutes(event.end), toMinutes(event.start) + 15),
    done: event.done.includes(date)
  };
}

/** The moment an occurrence starts (all-day events count from 9:00 AM for alerts). */
export function startsAt(occ) {
  const d = new Date(occ.day);
  if (occ.event.allDay) d.setHours(9, 0, 0, 0);
  else d.setHours(Math.floor(occ.startMin / 60), occ.startMin % 60, 0, 0);
  return d;
}

export function alertAt(occ) {
  const minutes = ALERTS[occ.event.alert]?.minutes;
  if (minutes == null) return null;
  return new Date(startsAt(occ).getTime() - minutes * 60000);
}

/** Years since the first date, for birthdays and anniversaries ("turns 30", "5 years"). */
export function yearsOn(occ) {
  if (occ.event.kind !== 'birthday' && occ.event.kind !== 'anniversary') return null;
  const n = occ.day.getFullYear() - parseLocalDate(occ.event.date).getFullYear();
  return n > 0 ? n : null;
}

export function timeLabel(occ) {
  if (occ.event.allDay) return 'All day';
  const fmt = min => new Date(2000, 0, 1, Math.floor(min / 60), min % 60).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return `${fmt(occ.startMin)} \u2013 ${fmt(occ.endMin)}`;
}

export const startLabel = occ => occ.event.allDay ? 'All day'
  : new Date(2000, 0, 1, Math.floor(occ.startMin / 60), occ.startMin % 60).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
