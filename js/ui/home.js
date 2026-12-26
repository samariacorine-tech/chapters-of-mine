// Home: greeting, date, the featured study and the day at a glance.
import { esc } from '../util.js';
import { icon, sectionById, sectionIndex } from '../sections.js';
import { state } from '../state.js';
import { featured } from '../featured.js';
import * as store from '../store.js';
import { studyCard, openStudyEditor } from './featured-ui.js';
import { divider } from './chapter.js';
import { openBackupSheet } from './settings.js';
import { cal, occurrences, startLabel, colorOf, yearsOn, toggleDone } from '../calendar.js';
import { openEventEditor } from './event-editor.js';
import { render as rerender } from '../state.js';
import { entriesOn, entryTitle, KINDS as JKINDS, MOODS } from '../journal.js';
import { journal } from '../journal.js';
import { openEntryEditor } from './entry-editor.js';
import { localISODate } from '../util.js';
import { wellness, cycleNow, logOn } from '../wellness.js';
import { nutrition, mealsOn, totals } from '../nutrition.js';
import { waterGlasses, handleWaterClick, openMealEditor } from './nutrition.js';
import { fitness, routinesOn, workoutsOn, workoutSummary, unfinished, weekly } from '../fitness.js';
import { beginWorkout } from './fitness.js';
import { openWorkout } from './workout.js';
import { todosOn, newTodo, saveTodo } from '../lists.js';
import { todoRow, handleTodoClick, openTodoEditor } from './lists.js';

const OVERVIEW = [
  { id: 'appointments', title: "Today's Appointments", icon: 'clock', section: 'calendar' },
  { id: 'reminders', title: 'Important Reminders', icon: 'bell', section: 'calendar' },
  { id: 'special', title: 'Upcoming Special Dates', icon: 'gift', section: 'calendar' },
  { id: 'todo', title: "Today's To-Do", icon: 'list', section: 'lists' },
  { id: 'journal', title: "Today's Journal", icon: 'pencil', section: 'journal' },
  { id: 'wellness', title: 'Wellness Today', icon: 'leaf', section: 'wellness' },
  { id: 'fitness', title: 'Workout Schedule', icon: 'dumbbell', section: 'fitness' },
  { id: 'nutrition', title: 'Nutrition', icon: 'cup', section: 'nutrition' }
];

const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const shortDay = (d, today) => {
  const diff = Math.round((addDays(d, 0) - addDays(today, 0)) / 86400000);
  return diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
};

function line(o, label, { check = false } = {}) {
  return `
    <li class="ov-line${o.done ? ' done' : ''}" style="--ev:${esc(colorOf(o.event))}">
      ${check ? `<button class="ev-check small" data-done="${esc(o.event.id)}" data-date="${o.date}" role="checkbox" aria-checked="${o.done}" aria-label="Mark ${esc(o.event.title)} ${o.done ? 'not done' : 'done'}">${o.done ? icon('check', 13) : ''}</button>` : '<i></i>'}
      <button class="ov-ev" data-ev="${esc(o.event.id)}" data-date="${o.date}"><span>${esc(o.event.title || 'Untitled')}</span><small>${esc(label)}</small></button>
    </li>`;
}

/** Live content for the calendar cards on Home. Returns null for sections not built yet. */
function liveCard(item) {
  const today = new Date();
  const t0 = addDays(today, 0);
  if (item.id === 'appointments') {
    const list = occurrences(t0, t0).filter(o => o.event.kind === 'appointment');
    const nowMin = today.getHours() * 60 + today.getMinutes();
    const upcoming = list.filter(o => o.event.allDay || o.endMin >= nowMin);
    if (!upcoming.length) return { empty: list.length ? 'All done for today.' : 'Nothing scheduled today.' };
    return { html: upcoming.slice(0, 4).map(o => line(o, startLabel(o))).join(''), more: upcoming.length - 4 };
  }
  if (item.id === 'reminders') {
    const list = occurrences(t0, addDays(t0, 1)).filter(o => o.event.kind === 'reminder' || o.event.kind === 'deadline');
    if (!list.length) return { empty: 'No reminders or deadlines today or tomorrow.' };
    return { html: list.slice(0, 4).map(o => line(o, `${shortDay(o.day, today)}${o.event.allDay ? '' : ' \u00B7 ' + startLabel(o)}`, { check: true })).join(''), more: list.length - 4 };
  }
  if (item.id === 'special') {
    const list = occurrences(t0, addDays(t0, 30)).filter(o => o.event.kind === 'birthday' || o.event.kind === 'anniversary');
    if (!list.length) return { empty: 'No birthdays or anniversaries in the next 30 days.' };
    return { html: list.slice(0, 4).map(o => {
      const y = yearsOn(o);
      const extra = y ? (o.event.kind === 'birthday' ? ` \u00B7 turns ${y}` : ` \u00B7 ${y} years`) : '';
      return line(o, shortDay(o.day, today) + extra);
    }).join(''), more: list.length - 4 };
  }
  if (item.id === 'wellness') {
    const iso = localISODate(today);
    const logged = !!logOn(iso);
    if (!wellness.settings.showOnHome) {
      return { empty: logged ? 'Today is logged. Your wellness notes stay private here.' : 'Not logged yet today. Your wellness notes stay private here.' };
    }
    const now = cycleNow();
    if (!now) return { empty: logged ? 'Today is logged.' : 'Log your mood, energy and cycle in Wellness.' };
    const line = now.inPeriod ? `Period day ${now.day}` : now.late ? `Period estimated ${now.late} days ago` : `Next period in about ${now.daysUntil} days (estimate)`;
    return { html: `<li class="ov-line" style="--ev:#C2477A"><i></i><span class="ov-ev"><span>Cycle day ${now.day}</span><small>${esc(line)}</small></span></li>
      <li class="ov-line" style="--ev:var(--accent)"><i></i><span class="ov-ev"><span>${logged ? 'Today is logged' : 'Not logged yet today'}</span></span></li>` };
  }
  if (item.id === 'nutrition') {
    const iso = localISODate(today);
    const t = totals(iso);
    const meals = mealsOn(iso);
    const summary = meals.length ? `${meals.length} ${meals.length === 1 ? 'meal' : 'meals'} logged${t.calories != null && nutrition.settings.showMacros ? ` \u00B7 ${t.calories.toLocaleString()} calories` : ''}` : 'No meals logged yet today.';
    return { raw: `<span class="ov-detail">${esc(summary)}</span>${waterGlasses(iso, 'small')}` };
  }
  if (item.id === 'todo') {
    const list = todosOn(localISODate(today));
    if (!list.length) return { empty: 'Nothing on your list today. Tap + to add a task.' };
    const left = list.filter(t => !t.done).length;
    return { raw: `<span class="ov-detail">${left ? `${left} of ${list.length} left` : 'All done. Well done!'}</span><ul class="todo-list compact">${list.slice(0, 5).map(t => todoRow(t, { compact: true })).join('')}</ul>${list.length > 5 ? `<span class="ov-detail">and ${list.length - 5} more</span>` : ''}` };
  }
  if (item.id === 'fitness') {
    const iso = localISODate(today);
    const done = workoutsOn(iso).filter(w => w.finishedAt);
    const planned = routinesOn(iso).filter(r => !done.some(w => w.routineId === r.id));
    const open = unfinished();
    const lines = [];
    if (open) lines.push(`<li class="ov-line" style="--ev:var(--accent)"><i></i><button class="ov-ev" data-workout="${esc(open.id)}"><span>${esc(open.name)}</span><small>In progress \u00B7 tap to continue</small></button></li>`);
    for (const w of done) { const s = workoutSummary(w); lines.push(`<li class="ov-line done" style="--ev:var(--accent)"><i></i><button class="ov-ev" data-workout="${esc(w.id)}"><span>${esc(w.name)}</span><small>Done \u00B7 ${s.sets} ${s.sets === 1 ? 'set' : 'sets'}</small></button></li>`); }
    for (const r of planned) if (!open || open.routineId !== r.id) lines.push(`<li class="ov-line" style="--ev:var(--accent)"><i></i><button class="ov-ev" data-start-routine="${esc(r.id)}"><span>${esc(r.name)}</span><small>Planned today \u00B7 tap to start</small></button></li>`);
    if (!lines.length) {
      const wk = weekly(1)[0];
      return { empty: fitness.routines.length ? `Rest day. ${wk.workouts} ${wk.workouts === 1 ? 'workout' : 'workouts'} so far this week.` : 'Build a weekly routine to see it here each day.' };
    }
    return { html: lines.slice(0, 4).join(''), more: lines.length - 4 };
  }
  if (item.id === 'journal') {
    const pages = entriesOn(localISODate(today));
    if (!pages.length) return { empty: "Start today's page: a diary entry, gratitude or a quiet reflection.", link: 'journal', add: 'Write' };
    return { html: pages.slice(0, 4).map(e => `
      <li class="ov-line" style="--ev:var(--accent)"><i></i>
        <button class="ov-ev" data-entry="${esc(e.id)}"><span>${esc(entryTitle(e))}</span><small>${MOODS[e.mood] ? MOODS[e.mood].face + ' ' : ''}${esc(JKINDS[e.kind]?.name || '')}</small></button></li>`).join(''),
      more: pages.length - 4, link: 'journal', add: 'Write' };
  }
  return null;
}

const DETAILS = {
  journal: "Start today's page: a diary entry, gratitude or a quiet reflection.",
  wellness: 'Mood, energy and cycle notes for today, kept private.',
  fitness: "Today's planned routine and your recent progress.",
  nutrition: 'Log breakfast, lunch, dinner, snacks and water.'
};

function greeting(now) {
  const h = now.getHours();
  const part = h >= 5 && h < 12 ? 'Good morning' : h >= 12 && h < 17 ? 'Good afternoon' : 'Good evening';
  const name = (state.prefs.name || '').trim();
  return name ? `${part}, ${name}.` : `${part}.`;
}

function dayOfYear(d) {
  return Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(d.getFullYear(), 0, 1)) / 86400000) + 1;
}

const isStandalone = () => window.navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const isAppleTouch = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

function installTip() {
  if (isStandalone() || !isAppleTouch() || state.ui.installTipHidden) return '';
  return `
    <aside class="install-tip glass">
      <span class="install-icon">${icon('share', 20)}</span>
      <p><strong>Keep Chapters of Mine on your Home Screen.</strong> Tap the Share button in Safari, then <em>Add to Home Screen</em>. It will then open like an app and work without internet.</p>
      <button class="text-btn" data-action="hide-install">Not now</button>
    </aside>`;
}

const BACKUP_EVERY_DAYS = 7;
const DAY = 86400000;

/** A gentle note on Home once a week has passed without a backup. */
function backupReminder(now) {
  const { lastBackup, notebookStarted, backupSnooze } = state.ui;
  if (backupSnooze && now < new Date(backupSnooze)) return '';
  const since = new Date(lastBackup || notebookStarted || now);
  const days = Math.floor((now - since) / DAY);
  if (days < BACKUP_EVERY_DAYS) return '';
  const text = lastBackup
    ? `It has been ${days} days since your last backup.`
    : 'You have not made a backup yet.';
  return `
    <aside class="install-tip backup-tip glass" aria-label="Backup reminder">
      <span class="install-icon">${icon('shield', 20)}</span>
      <p><strong>${esc(text)}</strong> Your notebook lives only on this device. A backup saved to iCloud Drive brings everything back if it is ever lost.</p>
      <span class="backup-tip-actions">
        <button class="btn small primary" data-action="backup-now">${icon('download', 16)} Back Up Now</button>
        <button class="text-btn" data-action="backup-later">Remind Me Tomorrow</button>
      </span>
    </aside>`;
}

export function render() {
  const now = new Date();
  const dateLine = now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  return `
    <section class="home">
      ${backupReminder(now)}
      ${installTip()}
      <header class="home-header">
        <div>
          <p class="eyebrow">${esc(dateLine)}</p>
          <h1 class="display welcome">Welcome back to your story.</h1>
          <p class="greeting">${esc(greeting(now))}</p>
          <p class="soft">Day ${dayOfYear(now)} of your ${now.getFullYear()} chapter.</p>
        </div>
        <div class="date-seal" aria-hidden="true">
          <span>${esc(now.toLocaleDateString(undefined, { month: 'short' }))}</span>
          <strong>${now.getDate()}</strong>
          <span>${esc(now.toLocaleDateString(undefined, { weekday: 'short' }))}</span>
        </div>
      </header>

      ${studyCard(featured.current)}

      ${divider()}

      <div class="section-head">
        <p class="eyebrow">Today at a glance</p>
        <h2>Your Daily Overview</h2>
      </div>

      <div class="overview">
        ${OVERVIEW.map(item => {
          const s = sectionById(item.section);
          const live = liveCard(item);
          const style = `--tab:var(--tab-${sectionIndex(s.id) % 9})`;
          if (live) {
            return `
          <div class="ov-card live" style="${style}">
            <span class="ov-top">
              <span class="ov-icon">${icon(item.icon, 19)}</span>
              ${item.id === 'wellness' ? '' : item.id === 'todo' ? `<button class="text-btn small" data-add-todo aria-label="Add a task">${icon('plus', 16)}</button>` : item.id === 'fitness' ? `<button class="text-btn small" data-start-home aria-label="Start a workout">${icon('plus', 16)}</button>` : item.id === 'nutrition' ? `<button class="text-btn small" data-add-meal-home aria-label="Add a meal">${icon('plus', 16)}</button>` : item.id === 'journal' ? `<button class="text-btn small" data-write-today aria-label="Write today's page">${icon('plus', 16)}</button>` : `<button class="text-btn small" data-new-kind="${item.id === 'special' ? 'birthday' : item.id === 'reminders' ? 'reminder' : 'appointment'}" aria-label="Add to ${esc(item.title)}">${icon('plus', 16)}</button>`}
            </span>
            <strong>${esc(item.title)}</strong>
            ${live.raw ? live.raw : live.html ? `<ul class="ov-list">${live.html}</ul>` : `<span class="ov-detail">${esc(live.empty)}</span>`}
            ${live.more > 0 ? `<span class="ov-detail">and ${live.more} more</span>` : ''}
            <button class="ov-link" data-go="${s.id}">Open ${esc(s.title)} ${icon('arrow', 16)}</button>
          </div>`;
          }
          return `
          <button class="ov-card" data-go="${s.id}" style="${style}">
            <span class="ov-top">
              <span class="ov-icon">${icon(item.icon, 19)}</span>
              <span class="ov-badge" aria-label="Arrives in phase ${s.phase}">Phase ${s.phase}</span>
            </span>
            <strong>${esc(item.title)}</strong>
            <span class="ov-detail">${esc(DETAILS[s.id] || '')}</span>
            <span class="ov-link">Open ${esc(s.title)} ${icon('arrow', 16)}</span>
          </button>`;
        }).join('')}
      </div>

      <p class="tagline">My Life. My Growth. My Chapters.</p>
    </section>`;
}

let clock = null;

export function bind(root) {
  root.querySelector('[data-action="edit-study"]')?.addEventListener('click', openStudyEditor);
  root.querySelector('.overview')?.addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.done) { await toggleDone(b.dataset.done, b.dataset.date); rerender({ keepScroll: true }); }
    else if (b.dataset.ev) { const ev = cal.events.find(x => x.id === b.dataset.ev); if (ev) openEventEditor(ev, b.dataset.date); }
    else if (b.hasAttribute('data-add-todo')) openTodoEditor(null, { date: localISODate() });
    else if (await handleTodoClick(b) === true) rerender({ keepScroll: true });
    else if (b.dataset.workout) { const w = fitness.workouts.find(x => x.id === b.dataset.workout); if (w) openWorkout(w); }
    else if (b.dataset.startRoutine) beginWorkout(fitness.routines.find(r => r.id === b.dataset.startRoutine));
    else if (b.hasAttribute('data-start-home')) beginWorkout(null);
    else if (b.dataset.entry) { const en = journal.entries.find(x => x.id === b.dataset.entry); if (en) openEntryEditor(en); }
    else if (b.hasAttribute('data-write-today')) openEntryEditor(null, {});
    else if (await handleWaterClick(b)) rerender({ keepScroll: true });
    else if (b.hasAttribute('data-add-meal-home')) {
      const h = new Date().getHours();
      openMealEditor(null, { mealType: h < 11 ? 'breakfast' : h < 15 ? 'lunch' : h < 21 ? 'dinner' : 'snack', date: localISODate() });
    }
    else if (b.dataset.newKind) {
      openEventEditor(null, undefined, b.dataset.newKind);
    }
  });
  root.querySelector('[data-action="backup-now"]')?.addEventListener('click', () => openBackupSheet());
  root.querySelector('[data-action="backup-later"]')?.addEventListener('click', e => {
    const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(4, 0, 0, 0);
    state.ui.backupSnooze = d.toISOString();
    store.set('backupSnooze', state.ui.backupSnooze);
    e.target.closest('.backup-tip')?.remove();
  });
  root.querySelector('[data-action="hide-install"]')?.addEventListener('click', e => {
    state.ui.installTipHidden = true;
    store.set('installTipHidden', true);
    e.target.closest('.install-tip')?.remove();
  });
  // Keep the greeting and date current if the app stays open.
  clearInterval(clock);
  clock = setInterval(() => {
    if (state.section !== 'home') { clearInterval(clock); return; }
    const g = root.querySelector('.greeting');
    if (g) g.textContent = greeting(new Date());
  }, 60000);
}
