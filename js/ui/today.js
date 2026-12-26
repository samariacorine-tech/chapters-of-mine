// Today: a board of glanceable cards, the web app's stand-in for Home Screen widgets.
// Cards can be added, removed, resized and reordered. Journal, wellness and budget cards
// show no private details unless the person turns that on.
import { esc, localISODate, parseLocalDate } from '../util.js';
import { icon, sectionById, sectionIndex } from '../sections.js';
import { state, go, render as rerender } from '../state.js';
import * as store from '../store.js';
import { cal, occurrences, startLabel, colorOf, toggleDone } from '../calendar.js';
import { featured, reference, dayNumber, totalDays } from '../featured.js';
import { fitness, routinesOn, workoutsOn, unfinished } from '../fitness.js';
import { todosOn } from '../lists.js';
import { entriesOn, entryTitle, MOODS, journal } from '../journal.js';
import { logOn, cycleNow } from '../wellness.js';
import { waterOn } from '../nutrition.js';
import { budget, monthSummary, money } from '../budget.js';
import { openEventEditor } from './event-editor.js';
import { openTodoEditor, handleTodoClick, todoRow } from './lists.js';
import { waterGlasses, handleWaterClick } from './nutrition.js';
import { beginWorkout } from './fitness.js';
import { openWorkout } from './workout.js';
import { openEntryEditor } from './entry-editor.js';
import { openNotebook } from './bible.js';
import { openSheet, toast } from './dialogs.js';
import { boards } from '../board.js';
import { boardHTML, loadImages } from './board.js';

export const SIZES = { s: 'Small', m: 'Medium', l: 'Large' };

/** Every kind of card. `private` cards hide details until the person allows them. */
export const CARDS = {
  agenda: { title: 'Daily Agenda', icon: 'clock', section: 'calendar', sizes: ['m', 'l'], about: "Today's events and timed tasks in order." },
  month: { title: 'Monthly Calendar', icon: 'calendar', section: 'calendar', sizes: ['m', 'l'], about: 'This month at a glance. Tap a day to open it.' },
  upcoming: { title: 'Upcoming Events', icon: 'bell', section: 'calendar', sizes: ['s', 'm', 'l'], about: 'The next two weeks of events and special dates.' },
  reminders: { title: 'Daily Reminders', icon: 'flag', section: 'calendar', sizes: ['s', 'm', 'l'], about: "Today's reminders, deadlines and to-dos." },
  scripture: { title: 'Featured Scripture', icon: 'bible', section: 'bible', sizes: ['s', 'm', 'l'], about: 'Your featured Bible study and its verses.' },
  workout: { title: 'Workout Schedule', icon: 'dumbbell', section: 'fitness', sizes: ['s', 'm', 'l'], about: 'This week’s routines and today’s workout.' },
  water: { title: 'Water', icon: 'cup', section: 'nutrition', sizes: ['s', 'm'], about: 'Tap a glass to log water.' },
  journal: { title: 'Journal', icon: 'pencil', section: 'journal', sizes: ['s', 'm'], private: true, about: "A shortcut to today's page." },
  wellness: { title: 'Wellness', icon: 'leaf', section: 'wellness', sizes: ['s', 'm'], private: true, about: 'Whether today is logged.' },
  board: { title: 'Vision Board', icon: 'pin', section: 'board', sizes: ['m', 'l'], about: 'Your latest vision board, always in view.' },
  budget: { title: 'Budget', icon: 'wallet', section: 'budget', sizes: ['s', 'm'], private: true, about: 'This month’s money plan.' }
};

const DEFAULT_CARDS = () => [
  { type: 'agenda', size: 'l' },
  { type: 'scripture', size: 'm' },
  { type: 'reminders', size: 'm' },
  { type: 'month', size: 'm' },
  { type: 'upcoming', size: 'm' },
  { type: 'workout', size: 'm' },
  { type: 'water', size: 's' },
  { type: 'journal', size: 's' }
];

export const today = { cards: DEFAULT_CARDS(), showPrivate: false, startHere: false };

export async function loadToday() {
  const saved = await store.get('todaySettings', null);
  if (saved) Object.assign(today, saved);
  today.cards = (today.cards || []).filter(c => CARDS[c.type]);
  return today;
}
const saveToday = () => store.set('todaySettings', { cards: today.cards, showPrivate: today.showPrivate, startHere: today.startHere });

const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const dayLabel = (d, t) => {
  const diff = Math.round((addDays(d, 0) - addDays(t, 0)) / 86400000);
  return diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
};
const empty = text => `<p class="tw-empty">${esc(text)}</p>`;
const evRow = (o, label, check = false) => `
  <li class="tw-row${o.done ? ' done' : ''}" style="--ev:${esc(colorOf(o.event))}">
    ${check ? `<button class="ev-check small" data-done="${esc(o.event.id)}" data-date="${o.date}" role="checkbox" aria-checked="${o.done}" aria-label="Mark ${esc(o.event.title)} ${o.done ? 'not done' : 'done'}">${o.done ? icon('check', 13) : ''}</button>` : '<i class="tw-dot"></i>'}
    <button class="tw-ev" data-ev="${esc(o.event.id)}" data-date="${o.date}"><span>${esc(o.event.title || 'Untitled')}</span><small>${esc(label)}</small></button>
  </li>`;

// ---------- Card contents ----------

function agenda(size, now) {
  const t0 = addDays(now, 0);
  const iso = localISODate(now);
  const items = occurrences(t0, t0).map(o => ({ sort: o.startMin, html: evRow(o, o.event.allDay ? 'All day' : startLabel(o), o.event.kind === 'reminder' || o.event.kind === 'deadline') }));
  for (const t of todosOn(iso).filter(t => t.time)) {
    const [h, m] = t.time.split(':').map(Number);
    items.push({ sort: h * 60 + m, html: todoRow(t, { compact: true }) });
  }
  if (!items.length) return empty('Nothing scheduled today. Enjoy the open page.');
  items.sort((a, b) => a.sort - b.sort);
  const max = size === 'l' ? 8 : 5;
  return `<ul class="tw-list todo-list compact">${items.slice(0, max).map(i => i.html).join('')}</ul>${items.length > max ? `<p class="tw-more">and ${items.length - max} more</p>` : ''}`;
}

function month(size, now) {
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const busy = new Map();
  for (const o of occurrences(first, last)) { if (!busy.has(o.date)) busy.set(o.date, colorOf(o.event)); }
  const lead = first.getDay();
  const names = [...Array(7)].map((_, i) => new Date(2023, 0, 1 + i).toLocaleDateString(undefined, { weekday: 'narrow' }));
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push('<span></span>');
  for (let d = 1; d <= last.getDate(); d++) {
    const iso = localISODate(new Date(now.getFullYear(), now.getMonth(), d));
    const isToday = d === now.getDate();
    const dot = busy.get(iso);
    cells.push(`<button class="tw-day${isToday ? ' today' : ''}" data-day="${iso}" aria-label="${esc(parseLocalDate(iso).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }))}${dot ? ', has events' : ''}">${d}${dot ? `<i style="background:${esc(dot)}"></i>` : ''}</button>`);
  }
  return `
    <p class="tw-sub">${esc(now.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }))}</p>
    <div class="tw-month${size === 'l' ? ' big' : ''}">${names.map(n => `<b aria-hidden="true">${esc(n)}</b>`).join('')}${cells.join('')}</div>`;
}

function upcoming(size, now) {
  const t0 = addDays(now, 0);
  const list = occurrences(addDays(t0, 1), addDays(t0, 14));
  if (!list.length) return empty('Nothing in the next two weeks.');
  const max = size === 's' ? 3 : size === 'm' ? 5 : 8;
  return `<ul class="tw-list">${list.slice(0, max).map(o => evRow(o, `${dayLabel(o.day, now)}${o.event.allDay ? '' : ' · ' + startLabel(o)}`)).join('')}</ul>${list.length > max ? `<p class="tw-more">and ${list.length - max} more</p>` : ''}`;
}

function reminders(size, now) {
  const t0 = addDays(now, 0);
  const evs = occurrences(t0, t0).filter(o => o.event.kind === 'reminder' || o.event.kind === 'deadline');
  const todos = todosOn(localISODate(now));
  const left = todos.filter(t => !t.done);
  if (!evs.length && !todos.length) return empty('No reminders today.');
  const max = size === 's' ? 3 : size === 'm' ? 5 : 9;
  const rows = [...evs.map(o => evRow(o, o.event.allDay ? (o.event.kind === 'deadline' ? 'Due today' : 'Today') : startLabel(o), true)), ...todos.map(t => todoRow(t, { compact: true }))];
  return `<p class="tw-sub">${todos.length ? (left.length ? `${left.length} of ${todos.length} to-dos left` : 'All to-dos done!') : `${evs.length} ${evs.length === 1 ? 'reminder' : 'reminders'}`}</p>
    <ul class="tw-list todo-list compact">${rows.slice(0, max).join('')}</ul>${rows.length > max ? `<p class="tw-more">and ${rows.length - max} more</p>` : ''}`;
}

function scripture(size, now) {
  const s = featured.current;
  if (!s) return empty('Feature a Bible study to see it here.');
  const passage = (s.passage || '').trim();
  const limit = size === 's' ? 90 : size === 'm' ? 220 : 600;
  const text = passage.length > limit ? passage.slice(0, limit).replace(/\s+\S*$/, '') + '…' : passage;
  const day = Math.min(dayNumber(s, now), totalDays(s));
  return `
    <button class="tw-scripture" data-study="${esc(s.id)}">
      <span class="tw-ref">${esc(reference(s))}</span>
      ${size !== 's' ? `<strong>${esc(s.title || 'Untitled study')}</strong>` : ''}
      ${text ? `<q>${esc(text)}</q>` : '<span class="tw-empty">Add the verses in Bible Study.</span>'}
      <small>Day ${day} of ${totalDays(s)}</small>
    </button>`;
}

function workout(size, now) {
  const iso = localISODate(now);
  const open = unfinished();
  const doneToday = workoutsOn(iso).filter(w => w.finishedAt);
  const planned = routinesOn(iso).filter(r => !doneToday.some(w => w.routineId === r.id));
  let todayLine;
  if (open) todayLine = `<button class="btn small primary" data-workout="${esc(open.id)}">Continue ${esc(open.name)}</button>`;
  else if (planned.length) todayLine = `<button class="btn small primary" data-start-routine="${esc(planned[0].id)}">${icon('dumbbell', 16)} Start ${esc(planned[0].name)}</button>`;
  else if (doneToday.length) todayLine = `<p class="tw-sub">Done today: ${esc(doneToday.map(w => w.name).join(', '))}. Well done!</p>`;
  else todayLine = `<p class="tw-sub">${fitness.routines.length ? 'Rest day today.' : 'Build a weekly routine in Fitness.'}</p>`;
  if (size === 's') return todayLine;
  const start = addDays(now, -now.getDay());
  const week = [...Array(7)].map((_, i) => {
    const d = addDays(start, i);
    const di = localISODate(d);
    const r = routinesOn(di);
    const done = workoutsOn(di).some(w => w.finishedAt);
    return `<span class="tw-wday${di === iso ? ' today' : ''}${done ? ' done' : ''}${r.length ? ' planned' : ''}" title="${esc(r.map(x => x.name).join(', ') || 'Rest')}">
      <b>${esc(d.toLocaleDateString(undefined, { weekday: 'narrow' }))}</b>
      <i>${done ? icon('check', 13) : ''}</i>
      ${size === 'l' ? `<small>${esc(r.map(x => x.name).join(', ') || 'Rest')}</small>` : ''}
    </span>`;
  }).join('');
  return `<div class="tw-week" aria-label="This week's workouts">${week}</div>${todayLine}`;
}

function water(size, now) {
  return waterGlasses(localISODate(now), 'small');
}

const hidden = text => `<p class="tw-empty">${icon('lock', 14)} ${esc(text)}</p>`;

function journalCard(size, now) {
  const pages = entriesOn(localISODate(now));
  const write = `<button class="btn small" data-write-today>${icon('pencil', 16)} ${size === 's' ? 'Write' : 'Write today’s page'}</button>`;
  if (!today.showPrivate) return `${hidden('Your entries stay private here.')}${write}`;
  if (!pages.length) return `<p class="tw-sub">No page yet today.</p>${write}`;
  return `<ul class="tw-list">${pages.slice(0, size === 's' ? 2 : 4).map(e => `<li class="tw-row" style="--ev:var(--accent)"><i class="tw-dot"></i><button class="tw-ev" data-entry="${esc(e.id)}"><span>${esc(entryTitle(e))}</span><small>${MOODS[e.mood] ? MOODS[e.mood].face : ''}</small></button></li>`).join('')}</ul>${write}`;
}

function wellnessCard(size, now) {
  const logged = !!logOn(localISODate(now));
  const open = `<button class="btn small" data-go="wellness">${logged ? 'Open Wellness' : 'Log Today'}</button>`;
  if (!today.showPrivate) return `${hidden('Your wellness notes stay private here.')}${open}`;
  const c = cycleNow();
  return `<p class="tw-sub">${logged ? 'Today is logged.' : 'Not logged yet today.'}</p>${c ? `<p class="tw-sub">Cycle day ${c.day}${c.inPeriod ? ' · period' : c.daysUntil != null ? ` · next in about ${c.daysUntil} days (estimate)` : ''}</p>` : ''}${open}`;
}

function budgetCard(size, now) {
  const open = '<button class="btn small" data-go="budget">Open Budget</button>';
  if (!today.showPrivate) return `${hidden('Your amounts stay private here.')}${open}`;
  const m = monthSummary(localISODate(now).slice(0, 7));
  if (!m.count) return `<p class="tw-sub">No paychecks yet this month.</p>${open}`;
  return `<p class="tw-big">${esc(money(m.income))}</p><p class="tw-sub">${m.left > 0 ? `${esc(money(m.left))} left to plan` : m.left < 0 ? `${esc(money(-m.left))} over plan` : 'Every cent has a job'}</p>${open}`;
}

function boardCard() {
  const b = boards.list[0];
  if (!b) return `<p class="tw-sub">Pin photos, notes and stickers on a vision board.</p><button class="btn small" data-go="board">Make a Board</button>`;
  return `<button class="tw-board" data-open-board="${esc(b.id)}" aria-label="Open ${esc(b.name)}">${boardHTML(b)}</button>`;
}

const BODY = { board: boardCard, agenda, month, upcoming, reminders, scripture, workout, water, journal: journalCard, wellness: wellnessCard, budget: budgetCard };

function card(c, i, editing, now) {
  const def = CARDS[c.type];
  const s = sectionById(def.section);
  const style = `--tab:var(--tab-${sectionIndex(s.id) % 9})`;
  return `
    <article class="tw tw-${c.size}${editing ? ' editing' : ''}" style="${style}" data-i="${i}" aria-label="${esc(def.title)}">
      <header class="tw-head">
        <span class="tw-icon">${icon(def.icon, 17)}</span>
        <h2>${esc(def.title)}</h2>
        ${editing ? '' : `<button class="tw-open" data-go="${s.id}" aria-label="Open ${esc(s.title)}">${icon('arrow', 16)}</button>`}
      </header>
      <div class="tw-body">${BODY[c.type](c.size, now)}</div>
      ${editing ? `
        <div class="tw-edit" role="group" aria-label="Arrange ${esc(def.title)}">
          <button class="round-btn" data-move="-1" aria-label="Move earlier"${i === 0 ? ' disabled' : ''}>${icon('chevronLeft', 18)}</button>
          <div class="segmented tw-size" role="radiogroup" aria-label="Card size">
            ${def.sizes.map(z => `<button role="radio" aria-checked="${c.size === z}" data-size="${z}">${SIZES[z]}</button>`).join('')}
          </div>
          <button class="round-btn" data-move="1" aria-label="Move later"${i === today.cards.length - 1 ? ' disabled' : ''}>${icon('chevronRight', 18)}</button>
          <button class="round-btn danger" data-remove aria-label="Remove ${esc(def.title)}">${icon('trash', 17)}</button>
        </div>` : ''}
    </article>`;
}

export function render() {
  const now = new Date();
  const editing = !!state.ui.todayEdit;
  const dateLine = now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  return `
    <section class="today-page">
      <header class="page-head today-head">
        <div>
          <p class="eyebrow">${esc(dateLine)}</p>
          <h1 class="display">Today</h1>
          <p class="motto">${esc(sectionById('today').motto)}</p>
        </div>
        <button class="btn small${editing ? ' primary' : ''}" data-edit>${editing ? `${icon('check', 16)} Done` : `${icon('pencil', 16)} Edit Cards`}</button>
      </header>
      ${editing ? `
        <div class="today-settings glass">
          <label class="switch-row"><span>Show private details<br><small class="soft">Journal titles, wellness and budget amounts appear on their cards</small></span>
            <input type="checkbox" class="switch" data-private${today.showPrivate ? ' checked' : ''}></label>
          <label class="switch-row"><span>Open the app to Today</span>
            <input type="checkbox" class="switch" data-start-here${today.startHere ? ' checked' : ''}></label>
          <div class="today-settings-actions">
            <button class="btn small primary" data-add-card>${icon('plus', 16)} Add a Card</button>
            <button class="btn small ghost" data-reset-cards>Restore Default Cards</button>
          </div>
        </div>` : ''}
      ${today.cards.length
        ? `<div class="tw-grid">${today.cards.map((c, i) => card(c, i, editing, now)).join('')}</div>`
        : `<div class="tw-none"><p>No cards yet.</p><button class="btn primary" data-add-card>${icon('plus', 18)} Add a Card</button></div>`}
      <p class="field-note today-note">Home Screen widgets can only come from App Store apps, so this page is your widget board. Add Chapters of Mine to your Home Screen and turn on “Open the app to Today” for one-tap access.</p>
    </section>`;
}

function openAddCard() {
  const have = new Set(today.cards.map(c => c.type));
  openSheet({
    title: 'Add a Card',
    build(sheet, close) {
      const list = Object.entries(CARDS).filter(([k]) => !have.has(k));
      sheet.querySelector('.sheet-body').innerHTML = list.length ? `
        <div class="add-card-list">
          ${list.map(([k, d]) => `
            <button class="add-card" data-type="${k}" style="--tab:var(--tab-${sectionIndex(d.section) % 9})">
              <span class="tw-icon">${icon(d.icon, 18)}</span>
              <span><strong>${esc(d.title)}</strong><small>${esc(d.about)}${d.private ? ' Private details stay hidden unless you allow them.' : ''}</small></span>
              ${icon('plus', 18)}
            </button>`).join('')}
        </div>` : '<p>Every card is already on your Today page.</p>';
      sheet.addEventListener('click', async e => {
        const b = e.target.closest('[data-type]');
        if (!b) return;
        const d = CARDS[b.dataset.type];
        today.cards.push({ type: b.dataset.type, size: d.sizes.includes('m') ? 'm' : d.sizes[0] });
        await saveToday();
        close();
        toast(`${d.title} added`);
        rerender({ keepScroll: true });
      });
    }
  });
}

export function bind(root) {
  loadImages(root);
  root.addEventListener('change', async e => {
    const t = e.target;
    if (t.hasAttribute('data-private')) { today.showPrivate = t.checked; await saveToday(); rerender({ keepScroll: true }); }
    else if (t.hasAttribute('data-start-here')) { today.startHere = t.checked; await saveToday(); toast(t.checked ? 'The app will open to Today' : 'The app will open to Home'); }
  });
  root.addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    const art = b.closest('.tw');
    const i = art ? Number(art.dataset.i) : -1;
    if (b.hasAttribute('data-edit')) { state.ui.todayEdit = !state.ui.todayEdit; rerender({ keepScroll: true }); }
    else if (b.hasAttribute('data-add-card')) openAddCard();
    else if (b.hasAttribute('data-reset-cards')) { today.cards = DEFAULT_CARDS(); await saveToday(); toast('Default cards restored'); rerender({ keepScroll: true }); }
    else if (b.dataset.move && i >= 0) {
      const j = i + Number(b.dataset.move);
      [today.cards[i], today.cards[j]] = [today.cards[j], today.cards[i]];
      await saveToday(); rerender({ keepScroll: true });
    }
    else if (b.dataset.size && i >= 0) { today.cards[i].size = b.dataset.size; await saveToday(); rerender({ keepScroll: true }); }
    else if (b.hasAttribute('data-remove') && i >= 0) {
      const [gone] = today.cards.splice(i, 1);
      await saveToday(); toast(`${CARDS[gone.type].title} removed`); rerender({ keepScroll: true });
    }
    else if (b.dataset.done) { await toggleDone(b.dataset.done, b.dataset.date); rerender({ keepScroll: true }); }
    else if (b.dataset.ev) { const ev = cal.events.find(x => x.id === b.dataset.ev); if (ev) openEventEditor(ev, b.dataset.date); }
    else if (b.dataset.day) {
      state.ui.cal = { ...(state.ui.cal || { hidden: [] }), view: 'day', selected: b.dataset.day };
      go('calendar');
    }
    else if (b.dataset.study) openNotebook(b.dataset.study);
    else if (b.dataset.openBoard) { state.ui.board = { ...(state.ui.board || {}), open: b.dataset.openBoard, sel: null, panel: 'add', removed: null }; go('board'); }
    else if (b.dataset.workout) { const w = fitness.workouts.find(x => x.id === b.dataset.workout); if (w) openWorkout(w); }
    else if (b.dataset.startRoutine) beginWorkout(fitness.routines.find(r => r.id === b.dataset.startRoutine));
    else if (b.dataset.entry) { const en = journal.entries.find(x => x.id === b.dataset.entry); if (en) openEntryEditor(en); }
    else if (b.hasAttribute('data-write-today')) openEntryEditor(null, {});
    else if (await handleWaterClick(b)) rerender({ keepScroll: true });
    else if (await handleTodoClick(b) === true) rerender({ keepScroll: true });
  });
}
