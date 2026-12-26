// Prayer journal: prayer requests (with answers), written prayers and thanksgiving.
import * as store from './store.js';
import { uid, localISODate } from './util.js';

export const PRAYER_KINDS = {
  request: { name: 'Prayer Request', short: 'Request' },
  prayer: { name: 'Written Prayer', short: 'Prayer' },
  thanks: { name: 'Thanksgiving', short: 'Thanks' }
};

export const prayers = { list: [], loaded: false };

export async function loadPrayers() {
  prayers.list = await store.records('prayer');
  prayers.loaded = true;
}

export function newPrayer(kind = 'request', date = localISODate()) {
  return { id: uid(), type: 'prayer', kind, date, title: '', forWhom: '', text: '', studyId: null, answered: false, answeredOn: null, answer: '' };
}

export async function savePrayer(p) {
  const now = new Date().toISOString();
  const record = { ...p, title: (p.title || '').trim(), forWhom: (p.forWhom || '').trim(), created: p.created || now, updated: now };
  if (record.kind !== 'request') { record.answered = false; record.answeredOn = null; record.answer = ''; }
  if (record.answered && !record.answeredOn) record.answeredOn = localISODate();
  if (!record.answered) record.answeredOn = null;
  await store.putRecord(record);
  const i = prayers.list.findIndex(x => x.id === record.id);
  if (i >= 0) prayers.list[i] = record; else prayers.list.push(record);
  return record;
}

export async function deletePrayer(id) {
  await store.deleteRecord(id);
  prayers.list = prayers.list.filter(p => p.id !== id);
}

export const prayerTitle = p => p.title || (p.text || '').trim().split('\n')[0].slice(0, 60) || PRAYER_KINDS[p.kind]?.name || 'Prayer';

export function queryPrayers({ filter = 'open', text = '' } = {}) {
  const q = text.trim().toLowerCase();
  return prayers.list
    .filter(p => filter === 'all' ? true
      : filter === 'open' ? p.kind === 'request' && !p.answered
      : filter === 'answered' ? p.kind === 'request' && p.answered
      : p.kind !== 'request')
    .filter(p => !q || [p.title, p.text, p.forWhom, p.answer].some(v => (v || '').toLowerCase().includes(q)))
    .sort((a, b) => (b.answeredOn && filter === 'answered' ? b.answeredOn.localeCompare(a.answeredOn || '') : 0) || b.date.localeCompare(a.date) || (b.created || '').localeCompare(a.created || ''));
}

export const prayersOn = iso => prayers.list.filter(p => p.date === iso || p.answeredOn === iso);
export const openCount = () => prayers.list.filter(p => p.kind === 'request' && !p.answered).length;
export const answeredCount = () => prayers.list.filter(p => p.kind === 'request' && p.answered).length;
