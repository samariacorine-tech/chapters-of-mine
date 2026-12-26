// Journal entries: kinds with guided prompts, mood, page style and attachments.
import * as store from './store.js';
import { uid, localISODate } from './util.js';

/** Each kind opens with its own prompts. An empty prompt is a free page. */
export const KINDS = {
  diary:      { name: 'Diary',            icon: 'journal', prompts: [''] },
  free:       { name: 'Free Writing',     icon: 'pencil',  prompts: [''] },
  guided:     { name: 'Guided Reflection', icon: 'leaf',   prompts: ['How am I feeling right now, and why?', 'What took most of my energy today?', 'What do I want to carry into tomorrow?'] },
  gratitude:  { name: 'Gratitude',        icon: 'heart',   prompts: ['Three things I am grateful for today', 'Someone who made a difference', 'A small moment I want to remember'] },
  accomplishment: { name: 'Accomplishment', icon: 'flag',  prompts: ['What I accomplished', 'What it took to get here', 'How I will celebrate it'] },
  difficult:  { name: 'Difficult Moment', icon: 'shield',  prompts: ['What happened', 'How I felt and what I needed', 'What would help me now'] },
  lesson:     { name: 'Lesson Learned',   icon: 'bible',   prompts: ['The lesson', 'How I learned it', 'How I will live it out'] }
};

export const MOODS = {
  joyful:   { name: 'Joyful',   face: '\u{1F604}' },
  content:  { name: 'Content',  face: '\u{1F60A}' },
  calm:     { name: 'Calm',     face: '\u{1F60C}' },
  tired:    { name: 'Tired',    face: '\u{1F634}' },
  anxious:  { name: 'Anxious',  face: '\u{1F61F}' },
  sad:      { name: 'Sad',      face: '\u{1F622}' },
  frustrated: { name: 'Frustrated', face: '\u{1F624}' }
};

export const PAGE_STYLES = { lined: 'Lined', dotted: 'Dotted', grid: 'Grid', blank: 'Blank' };

export const journal = { entries: [], loaded: false };

export async function loadJournal() {
  journal.entries = (await store.records('journal')).map(normalize);
  journal.loaded = true;
}

function normalize(e) {
  return { kind: 'diary', title: '', mood: null, pageStyle: 'lined', favorite: false, sections: [{ prompt: '', text: '' }], attachments: [], ...e };
}

export function newEntry(kind = 'diary', date = localISODate()) {
  const k = KINDS[kind] || KINDS.diary;
  return normalize({ id: uid(), type: 'journal', kind, date, sections: k.prompts.map(prompt => ({ prompt, text: '' })) });
}

/** Switching kind keeps anything already written and adds the new kind's prompts. */
export function changeKind(entry, kind) {
  const written = entry.sections.filter(s => s.text.trim());
  const prompts = (KINDS[kind] || KINDS.diary).prompts;
  const sections = prompts.map(prompt => written.find(s => s.prompt === prompt) || { prompt, text: '' });
  for (const s of written) if (!sections.includes(s)) sections.push(s);
  return { ...entry, kind, sections };
}

export const entryText = e => e.sections.map(s => s.text).join('\n\n').trim();
export const entryTitle = e => e.title.trim() || (KINDS[e.kind] || KINDS.diary).name;

export async function saveEntry(e) {
  const now = new Date().toISOString();
  const record = normalize({ ...e, title: e.title.trim(), created: e.created || now, updated: now });
  await store.putRecord(record);
  const i = journal.entries.findIndex(x => x.id === record.id);
  if (i >= 0) journal.entries[i] = record; else journal.entries.push(record);
  return record;
}

export async function deleteEntry(id) {
  const e = journal.entries.find(x => x.id === id);
  await store.deleteRecord(id);
  for (const a of e?.attachments || []) if (!a.fromFiles) await store.deleteBlob(a.id).catch(() => {});
  journal.entries = journal.entries.filter(x => x.id !== id);
}

export const entriesOn = iso => journal.entries.filter(e => e.date === iso);

/** Search, filter and sort. */
export function query({ text = '', kind = 'all', mood = 'all', favorites = false, sort = 'newest' } = {}) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  let list = journal.entries.filter(e => {
    if (kind !== 'all' && e.kind !== kind) return false;
    if (mood !== 'all' && e.mood !== mood) return false;
    if (favorites && !e.favorite) return false;
    if (!words.length) return true;
    const hay = `${e.title} ${entryText(e)} ${e.sections.map(s => s.prompt).join(' ')}`.toLowerCase();
    return words.every(w => hay.includes(w));
  });
  const byDate = (a, b) => a.date.localeCompare(b.date) || (a.created || '').localeCompare(b.created || '');
  if (sort === 'oldest') list.sort(byDate);
  else if (sort === 'title') list.sort((a, b) => entryTitle(a).localeCompare(entryTitle(b)));
  else list.sort((a, b) => byDate(b, a));
  return list;
}
