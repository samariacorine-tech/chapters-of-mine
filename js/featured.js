// The featured Bible chapter or study shown on Home, and every study featured before it.
import * as store from './store.js';
import { uid, localISODate, parseLocalDate, daysBetween } from './util.js';

export const DURATIONS = { week: { name: 'Weekly', label: 'This Week' }, month: { name: 'Monthly', label: 'This Month' } };
export const LAYOUTS = { glass: 'Glass', artwork: 'Full Cover', paper: 'Paper' };

export function newStudy() {
  return {
    id: uid(),
    title: 'The Lord Is My Shepherd',
    book: 'Psalms',
    chapter: 23,
    verseStart: 1,
    verseEnd: 3,
    passage: 'The LORD is my shepherd; I shall not want. He maketh me to lie down in green pastures: he leadeth me beside the still waters. He restoreth my soul.',
    duration: 'week',
    startDate: localISODate(),
    artwork: 'cheetahLeather',
    layout: 'glass',
    useThemeColors: true,
    tint: '#B8955A',
    ...NOTEBOOK()
  };
}

/** The notebook pages every study carries. */
export const NOTEBOOK = () => ({ notes: '', reflections: '', lessons: '', prayer: '', highlights: [], entries: [], created: new Date().toISOString() });

/** A blank study for the library (not the Psalm 23 example). */
export function blankStudy() {
  return { ...newStudy(), title: '', book: 'John', chapter: 1, verseStart: null, verseEnd: null, passage: '' };
}

function normalize(s) {
  const d = newStudy();
  const n = { ...d, passage: '', ...NOTEBOOK(), ...(s || {}), id: (s && s.id) || d.id };
  n.highlights = Array.isArray(n.highlights) ? n.highlights : [];
  n.entries = Array.isArray(n.entries) ? n.entries : [];
  return n;
}

export function reference(s) {
  const name = s.book === 'Psalms' ? 'Psalm' : s.book;
  if (!s.verseStart) return `${name} ${s.chapter}`;
  if (s.verseEnd && s.verseEnd > s.verseStart) return `${name} ${s.chapter}:${s.verseStart}\u2013${s.verseEnd}`;
  return `${name} ${s.chapter}:${s.verseStart}`;
}

export function endDate(s) {
  const start = parseLocalDate(s.startDate);
  const end = new Date(start);
  if (s.duration === 'month') end.setMonth(end.getMonth() + 1);
  else end.setDate(end.getDate() + 7);
  return end;
}

export const totalDays = s => Math.max(1, daysBetween(parseLocalDate(s.startDate), endDate(s)));

/** Day of the study period (1-based), or null before it starts or after it ends. */
export function dayNumber(s, today = new Date()) {
  const day = daysBetween(parseLocalDate(s.startDate), today) + 1;
  return day >= 1 && day <= totalDays(s) ? day : null;
}

export const isComplete = (s, today = new Date()) => daysBetween(endDate(s), today) >= 0;

export const featured = {
  current: newStudy(),
  past: [],

  async load() {
    const saved = await store.get('featuredStudy', null);
    this.current = saved ? normalize(saved) : newStudy();
    this.past = ((await store.get('featuredStudyPast', [])) || []).map(normalize);
  },

  async save() {
    await store.set('featuredStudy', this.current);
    await store.set('featuredStudyPast', this.past);
  },

  /** Saves edits to the study featured now. */
  async update(study) {
    this.current = { ...study };
    await this.save();
  },

  /** Features a new study; the current one moves into the earlier list. */
  async featureNew(study) {
    this.past.unshift(this.current);
    this.current = { ...study, id: uid() };
    await this.save();
  },

  /** Features an earlier study again, keeping the current one in the list. */
  async refeature(id) {
    const i = this.past.findIndex(s => s.id === id);
    if (i < 0) return;
    const [revived] = this.past.splice(i, 1);
    revived.startDate = localISODate();
    this.past.unshift(this.current);
    this.current = revived;
    await this.save();
  },

  /** Every study, the featured one first. */
  all() { return [this.current, ...this.past]; },
  byId(id) { return this.all().find(s => s.id === id) || null; },
  isFeatured(id) { return this.current.id === id; },

  /** Adds a study to the library without featuring it. */
  async addStudy(study) {
    const s = normalize({ ...study, id: study.id || uid() });
    this.past.unshift(s);
    await this.save();
    return s;
  },

  /** Saves any study, featured or not. */
  async saveStudy(study) {
    const s = normalize({ ...study, updated: new Date().toISOString() });
    if (this.current.id === s.id) this.current = s;
    else {
      const i = this.past.findIndex(p => p.id === s.id);
      if (i >= 0) this.past[i] = s; else this.past.unshift(s);
    }
    await this.save();
    return s;
  },

  /** Puts a library study on Home. A finished study starts a new period from today. */
  async feature(id) {
    if (this.current.id === id) return;
    const i = this.past.findIndex(s => s.id === id);
    if (i < 0) return;
    const [s] = this.past.splice(i, 1);
    if (isComplete(s)) s.startDate = localISODate();
    this.past.unshift(this.current);
    this.current = s;
    await this.save();
  },

  async deletePast(id) {
    this.past = this.past.filter(s => s.id !== id);
    await this.save();
  }
};
