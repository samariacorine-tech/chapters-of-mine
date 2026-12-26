// Calendar: month, week and day views, category filters and the daily overview.
import { esc, roman, localISODate, parseLocalDate } from '../util.js';
import { sectionIndex, icon } from '../sections.js';
import { state, render as rerender } from '../state.js';
import { cal, KINDS, REPEATS, occurrences, colorOf, categoryOf, timeLabel, startLabel, yearsOn, toggleDone } from '../calendar.js';
import { openEventEditor, openCategoryEditor } from './event-editor.js';
import { entriesOn } from '../journal.js';
import { entryCard } from './journal.js';
import { openEntryEditor } from './entry-editor.js';
import { journal } from '../journal.js';
import { wellness, periodOn, estimatedDays, logOn, MOODS as WMOODS, cycleNow } from '../wellness.js';
import { mealsOn, waterOn, MEALS, nutrition } from '../nutrition.js';
import { openMealEditor, waterGlasses, handleWaterClick } from './nutrition.js';
import { fitness, routinesOn, workoutsOn, workoutSummary } from '../fitness.js';
import { openWorkout } from './workout.js';
import { beginWorkout } from './fitness.js';
import { prayersOn, prayerTitle, prayers } from '../prayer.js';
import { featured } from '../featured.js';
import { openNotebook, openPrayerEditor } from './bible.js';
import { todosOn } from '../lists.js';
import { todoRow, handleTodoClick } from './lists.js';
import { paychecksOn, money, budget } from '../budget.js';
import { openPaycheck } from './budget.js';

const VIEWS = { month: 'Month', week: 'Week', day: 'Day' };

function ui() {
  if (!state.ui.cal) state.ui.cal = { view: 'month', selected: localISODate(), hidden: [] };
  return state.ui.cal;
}

const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const weekStart = d => addDays(d, -d.getDay());
const fmt = (d, o) => d.toLocaleDateString(undefined, o);

function filterSet() {
  const hidden = new Set(ui().hidden);
  if (!hidden.size) return null;
  return new Set([...cal.categories.map(c => c.id), 'none'].filter(id => !hidden.has(id)));
}

function title(view, sel) {
  if (view === 'month') return fmt(sel, { month: 'long', year: 'numeric' });
  if (view === 'week') {
    const a = weekStart(sel), b = addDays(a, 6);
    const m = d => fmt(d, { month: 'short' });
    if (a.getFullYear() !== b.getFullYear()) return `${m(a)} ${a.getDate()}, ${a.getFullYear()} \u2013 ${m(b)} ${b.getDate()}, ${b.getFullYear()}`;
    if (a.getMonth() !== b.getMonth()) return `${m(a)} ${a.getDate()} \u2013 ${m(b)} ${b.getDate()}, ${b.getFullYear()}`;
    return `${m(a)} ${a.getDate()} \u2013 ${b.getDate()}, ${b.getFullYear()}`;
  }
  return fmt(sel, { weekday: 'long', month: 'long', day: 'numeric' });
}

/** One event in a list: time, color, title and small details. */
export function agendaItem(occ, { showDate = false } = {}) {
  const e = occ.event;
  const kind = KINDS[e.kind] || KINDS.appointment;
  const checkable = e.kind === 'reminder' || e.kind === 'deadline';
  const years = yearsOn(occ);
  const details = [
    showDate ? fmt(occ.day, { weekday: 'short', month: 'short', day: 'numeric' }) : '',
    kind.name + (years ? (e.kind === 'birthday' ? ` \u00B7 turns ${years}` : ` \u00B7 ${years} ${years === 1 ? 'year' : 'years'}`) : ''),
    categoryOf(e)?.name || ''
  ].filter(Boolean);
  return `
    <div class="ev${occ.done ? ' done' : ''}" style="--ev:${esc(colorOf(e))}">
      ${checkable ? `<button class="ev-check" data-done="${esc(e.id)}" data-date="${occ.date}" role="checkbox" aria-checked="${occ.done}" aria-label="Mark ${esc(e.title || 'reminder')} ${occ.done ? 'not done' : 'done'}">${occ.done ? icon('check', 16) : ''}</button>` : ''}
      <button class="ev-main" data-ev="${esc(e.id)}" data-date="${occ.date}">
        <span class="ev-time">${esc(timeLabel(occ))}</span>
        <span class="ev-title">${icon(kind.icon, 16)} ${esc(e.title || 'Untitled')}</span>
        <span class="ev-meta">
          ${esc(details.join(' \u00B7 '))}
          ${(REPEATS[e.repeat] || {}).freq ? `<span class="ev-flag" title="Repeats">${icon('repeat', 14)}</span>` : ''}
          ${e.attachments.length ? `<span class="ev-flag" title="${e.attachments.length} attachment${e.attachments.length > 1 ? 's' : ''}">${icon('clip', 14)}${e.attachments.length}</span>` : ''}
          ${e.location ? `<span class="ev-loc">${icon('pin', 14)} ${esc(e.location)}</span>` : ''}
        </span>
      </button>
    </div>`;
}

function dayPanel(sel, cats) {
  const iso = localISODate(sel);
  const items = occurrences(sel, sel, { categories: cats });
  const isToday = iso === localISODate();
  const pages = entriesOn(iso);
  return `
    <section class="day-panel" aria-label="Your day">
      <div class="day-panel-head">
        <div>
          <p class="eyebrow">${isToday ? 'Today' : 'Your day'}</p>
          <h2>${esc(fmt(sel, { weekday: 'long', month: 'long', day: 'numeric' }))}</h2>
        </div>
        <button class="btn small" data-new="${iso}">${icon('plus', 16)} Add</button>
      </div>
      ${items.length ? `<div class="agenda">${items.map(o => agendaItem(o)).join('')}</div>`
        : `<p class="empty">Nothing planned${isToday ? ' today' : ' for this day'}.</p>`}
      ${wellnessLine(iso)}
      ${mealsBlock(iso)}
      ${pages.length ? `<p class="eyebrow soft">Journal</p><div class="jlist compact">${pages.map(entryCard).join('')}</div>` : ''}
      <button class="text-btn day-write" data-write="${iso}">${icon('pencil', 16)} ${pages.length ? 'Write another page for this day' : 'Write a journal page for this day'}</button>
      ${fitnessBlock(iso)}
      ${bibleBlock(iso)}
      ${listBlock(iso)}
    </section>`;
}

/** A short, private wellness note for the day (only when shown on the Calendar). */
function wellnessLine(iso) {
  if (!wellness.settings.showOnCalendar) return '';
  const p = periodOn(iso);
  const log = logOn(iso);
  const parts = [];
  if (p) parts.push(`Period day ${Math.round((parseLocalDate(iso) - parseLocalDate(p.start)) / 86400000) + 1}`);
  else if (estimatedDays(iso, iso).has(iso)) parts.push('Period may start (estimate)');
  if (log?.mood && WMOODS[log.mood]) parts.push(`${WMOODS[log.mood].face} ${WMOODS[log.mood].name}`);
  if (log?.energy) parts.push(`energy ${log.energy} of 5`);
  if (!parts.length) return '';
  return `<button class="day-well" data-go="wellness">${icon('leaf', 16)} ${esc(parts.join(' \u00B7 '))}</button>`;
}

function listBlock(iso) {
  const todos = todosOn(iso), pays = paychecksOn(iso);
  if (!todos.length && !pays.length) return '';
  return `
    ${todos.length ? `<p class="eyebrow soft">To-do \u00B7 ${todos.filter(t => t.done).length} of ${todos.length} done</p><ul class="todo-list compact">${todos.map(t => todoRow(t, { compact: true })).join('')}</ul>` : ''}
    ${pays.length ? `<p class="eyebrow soft">Budget</p><div class="day-meals">${pays.map(p => `<button class="day-meal" data-open-pay="${esc(p.id)}"><small>Paycheck</small> ${esc(p.source || 'Paycheck')} \u00B7 ${esc(money(p.amount))}</button>`).join('')}</div>` : ''}`;
}

function bibleBlock(iso) {
  const pr = prayersOn(iso);
  const notes = featured.all().flatMap(st => st.entries.filter(e => e.date === iso).map(e => ({ e, st })));
  if (!pr.length && !notes.length) return '';
  return `
    <p class="eyebrow soft">Bible Study and Prayer</p>
    <div class="day-meals">
      ${notes.map(({ st }) => `<button class="day-meal" data-open-study="${esc(st.id)}"><small>Study</small> ${esc(st.title || 'Study')}</button>`).join('')}
      ${pr.map(p => `<button class="day-meal" data-open-prayer="${esc(p.id)}"><small>${p.answeredOn === iso ? 'Answered' : p.kind === 'request' ? 'Prayer request' : p.kind === 'thanks' ? 'Thanks' : 'Prayer'}</small> ${esc(prayerTitle(p))}</button>`).join('')}
    </div>`;
}

function fitnessBlock(iso) {
  const done = workoutsOn(iso);
  const today = localISODate();
  const planned = iso >= today ? routinesOn(iso).filter(r => !done.some(w => w.routineId === r.id)) : [];
  if (!done.length && !planned.length) return '';
  return `
    <p class="eyebrow soft">Fitness</p>
    <div class="day-meals">
      ${done.map(w => { const s = workoutSummary(w); return `<button class="day-meal" data-workout="${esc(w.id)}"><small>${w.finishedAt ? 'Done' : 'In progress'}</small> ${esc(w.name)} \u00B7 ${s.sets} ${s.sets === 1 ? 'set' : 'sets'}</button>`; }).join('')}
      ${planned.map(r => iso === today
        ? `<button class="day-meal" data-start-routine="${esc(r.id)}"><small>Planned</small> ${esc(r.name)} \u00B7 Start</button>`
        : `<button class="day-meal" data-go="fitness"><small>Planned</small> ${esc(r.name)}</button>`).join('')}
    </div>`;
}

function mealsBlock(iso) {
  const meals = mealsOn(iso);
  const water = waterOn(iso);
  if (!meals.length && !water) return '';
  const cal = meals.reduce((a, m) => a + (m.calories || 0), 0);
  return `
    <p class="eyebrow soft">Meals${cal && nutrition.settings.showMacros ? ` \u00B7 ${cal.toLocaleString()} calories` : ''}${water ? ` \u00B7 ${water} ${water === 1 ? 'glass' : 'glasses'} of water` : ''}</p>
    ${meals.length ? `<div class="day-meals">${meals.map(m => `<button class="day-meal" data-meal="${esc(m.id)}"><small>${esc(MEALS[m.mealType].name)}</small> ${esc(m.name || MEALS[m.mealType].name)}</button>`).join('')}</div>` : ''}`;
}

function monthView(sel, cats) {
  const first = new Date(sel.getFullYear(), sel.getMonth(), 1);
  const start = weekStart(first);
  const end = addDays(start, 41);
  const all = occurrences(start, end, { categories: cats });
  const byDate = new Map();
  for (const o of all) { if (!byDate.has(o.date)) byDate.set(o.date, []); byDate.get(o.date).push(o); }
  const today = localISODate();
  const selIso = localISODate(sel);
  const showCycle = wellness.settings.showOnCalendar;
  const estimated = showCycle ? estimatedDays(localISODate(start), localISODate(end)) : new Set();
  const names = Array.from({ length: 7 }, (_, i) => fmt(addDays(start, i), { weekday: 'short' }));
  let cells = '';
  for (let i = 0; i < 42; i++) {
    const d = addDays(start, i);
    const iso = localISODate(d);
    const list = byDate.get(iso) || [];
    const out = d.getMonth() !== sel.getMonth();
    cells += `
      <button class="mcell${out ? ' out' : ''}${iso === today ? ' today' : ''}${iso === selIso ? ' sel' : ''}" data-day="${iso}"
        ${iso === selIso ? 'aria-current="date"' : ''}>
        <span class="sr">${esc(fmt(d, { weekday: 'long', month: 'long', day: 'numeric' }))}${list.length ? `, ${list.length} ${list.length === 1 ? 'event' : 'events'}:` : ''}</span>
        <span class="mnum" aria-hidden="true">${d.getDate()}</span>
        <span class="mchips">${list.slice(0, 3).map(o => `<span class="mchip${o.done ? ' done' : ''}" style="--ev:${esc(colorOf(o.event))}">${esc(o.event.title || 'Untitled')}</span>`).join('')}${list.length > 3 ? `<span class="mmore">+${list.length - 3} more</span>` : ''}</span>
        ${showCycle && periodOn(iso) ? '<span class="mcycle" aria-hidden="true"></span>' : estimated.has(iso) ? '<span class="mcycle est" aria-hidden="true"></span>' : ''}
        <span class="mdots" aria-hidden="true">${list.slice(0, 4).map(o => `<i style="background:${esc(colorOf(o.event))}"></i>`).join('')}</span>
      </button>`;
  }
  return `
    <div class="month" role="group" aria-label="${esc(fmt(sel, { month: 'long', year: 'numeric' }))}">
      <div class="mhead">${names.map(n => `<span>${esc(n)}</span>`).join('')}</div>
      <div class="mgrid">${cells}</div>
    </div>
    ${dayPanel(sel, cats)}`;
}

function weekView(sel, cats) {
  const start = weekStart(sel);
  const all = occurrences(start, addDays(start, 6), { categories: cats });
  const today = localISODate();
  return `
    <div class="week">
      ${Array.from({ length: 7 }, (_, i) => {
        const d = addDays(start, i);
        const iso = localISODate(d);
        const list = all.filter(o => o.date === iso);
        return `
        <section class="wday${iso === today ? ' today' : ''}">
          <button class="wdate" data-day="${iso}" data-view="day">
            <span class="sr">Open ${esc(fmt(d, { weekday: 'long', month: 'long', day: 'numeric' }))}</span>
            <span aria-hidden="true">${esc(fmt(d, { weekday: 'short' }))}</span><strong aria-hidden="true">${d.getDate()}</strong>
          </button>
          <div class="wlist">
            ${list.length ? list.map(o => agendaItem(o)).join('') : `<button class="wempty" data-new="${iso}">${icon('plus', 15)} Add</button>`}
          </div>
        </section>`;
      }).join('')}
    </div>`;
}

const HOUR = 52; // pixels per hour in the day view

function dayView(sel, cats) {
  const list = occurrences(sel, sel, { categories: cats });
  const allDay = list.filter(o => o.event.allDay);
  const timed = list.filter(o => !o.event.allDay);
  // Place overlapping events side by side.
  const cols = [];
  const placed = timed.map(o => {
    let c = cols.findIndex(end => end <= o.startMin);
    if (c < 0) { c = cols.length; cols.push(0); }
    cols[c] = o.endMin;
    return { o, c };
  });
  const width = Math.max(1, cols.length);
  const hours = Array.from({ length: 24 }, (_, h) => `<div class="dhour" style="top:${h * HOUR}px"><span>${esc(new Date(2000, 0, 1, h).toLocaleTimeString(undefined, { hour: 'numeric' }))}</span></div>`).join('');
  const now = new Date();
  const nowLine = localISODate(sel) === localISODate(now) ? `<div class="dnow" style="top:${(now.getHours() * 60 + now.getMinutes()) / 60 * HOUR}px"></div>` : '';
  return `
    <div class="dayview">
      ${allDay.length ? `<div class="dallday"><p class="eyebrow soft">All day</p>${allDay.map(o => agendaItem(o)).join('')}</div>` : ''}
      <div class="dscroll" data-scroll-day>
        <div class="dgrid" style="height:${24 * HOUR}px">
          ${hours}
          ${placed.map(({ o, c }) => `
            <button class="dev${o.done ? ' done' : ''}" data-ev="${esc(o.event.id)}" data-date="${o.date}"
              style="--ev:${esc(colorOf(o.event))};top:${o.startMin / 60 * HOUR}px;height:${Math.max(26, (o.endMin - o.startMin) / 60 * HOUR - 3)}px;left:calc(64px + (100% - 70px) * ${c / width});width:calc((100% - 70px) / ${width} - 4px)">
              <strong>${esc(o.event.title || 'Untitled')}</strong>
              <span>${esc(startLabel(o))}${o.event.location ? ' \u00B7 ' + esc(o.event.location) : ''}</span>
            </button>`).join('')}
          ${nowLine}
        </div>
      </div>
      ${!list.length ? `<p class="empty">Nothing planned for this day. Tap New Event to add something.</p>` : ''}
    </div>`;
}

function filters() {
  const hidden = new Set(ui().hidden);
  const usesNone = cal.events.some(e => !e.categoryId || !cal.categories.some(c => c.id === e.categoryId));
  const chips = cal.categories.map(c => ({ id: c.id, name: c.name, color: c.color }));
  if (usesNone) chips.push({ id: 'none', name: 'No category', color: '#9A8B7A' });
  return `
    <div class="cat-filters" role="group" aria-label="Show categories">
      ${chips.map(c => `
        <button class="cat-chip${hidden.has(c.id) ? ' off' : ''}" data-filter="${esc(c.id)}" aria-pressed="${!hidden.has(c.id)}" style="--ev:${esc(c.color)}">
          <i></i>${esc(c.name)}
        </button>`).join('')}
      <button class="text-btn" data-action-cal="categories">${icon('tag', 16)} Categories</button>
    </div>`;
}

export function render() {
  const u = ui();
  const sel = parseLocalDate(u.selected);
  const cats = filterSet();
  const body = u.view === 'month' ? monthView(sel, cats) : u.view === 'week' ? weekView(sel, cats) : dayView(sel, cats);
  return `
    <section class="calendar">
      <header class="page-head cal-head">
        <div>
          <p class="eyebrow">Chapter ${roman(sectionIndex('calendar') + 1)}</p>
          <h1 class="display">Calendar</h1>
          <p class="motto">Every day holds a page worth keeping.</p>
        </div>
        <button class="btn primary" data-new="${u.selected}">${icon('plus', 18)} New Event</button>
      </header>

      <div class="cal-bar">
        <div class="cal-nav">
          <button class="round-btn" data-step="-1" aria-label="Previous ${u.view}">${icon('prev', 20)}</button>
          <h2 class="cal-title" aria-live="polite">${esc(title(u.view, sel))}</h2>
          <button class="round-btn" data-step="1" aria-label="Next ${u.view}">${icon('next', 20)}</button>
          <button class="btn small" data-today>Today</button>
        </div>
        <div class="segmented" role="radiogroup" aria-label="Calendar view">
          ${Object.entries(VIEWS).map(([k, v]) => `<button role="radio" aria-checked="${u.view === k}" data-view="${k}">${v}</button>`).join('')}
        </div>
      </div>

      ${filters()}

      ${body}
    </section>`;
}

function step(dir) {
  const u = ui();
  const d = parseLocalDate(u.selected);
  let next;
  if (u.view === 'month') {
    const target = new Date(d.getFullYear(), d.getMonth() + dir, 1);
    next = new Date(target.getFullYear(), target.getMonth(), Math.min(d.getDate(), new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()));
  } else next = addDays(d, u.view === 'week' ? 7 * dir : dir);
  u.selected = localISODate(next);
  rerender({ keepScroll: true });
}

export function bind(root) {
  const u = ui();
  root.addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (!b || !root.contains(b)) return;
    if (b.dataset.done) {
      await toggleDone(b.dataset.done, b.dataset.date);
      rerender({ keepScroll: true });
    } else if (b.dataset.ev) {
      const ev = cal.events.find(x => x.id === b.dataset.ev);
      if (ev) openEventEditor(ev, b.dataset.date);
    } else if (b.dataset.openPay) {
      openPaycheck(budget.paychecks.find(p => p.id === b.dataset.openPay));
    } else if (b.dataset.todoDone || b.dataset.todo) {
      if (await handleTodoClick(b) === true) rerender({ keepScroll: true });
    } else if (b.dataset.openStudy) {
      openNotebook(b.dataset.openStudy);
    } else if (b.dataset.openPrayer) {
      openPrayerEditor(prayers.list.find(p => p.id === b.dataset.openPrayer));
    } else if (b.dataset.workout) {
      const w = fitness.workouts.find(x => x.id === b.dataset.workout);
      if (w) openWorkout(w);
    } else if (b.dataset.startRoutine) {
      beginWorkout(fitness.routines.find(r => r.id === b.dataset.startRoutine));
    } else if (b.dataset.meal) {
      const m = nutrition.meals.find(x => x.id === b.dataset.meal);
      if (m) openMealEditor(m);
    } else if (b.dataset.write) {
      openEntryEditor(null, { date: b.dataset.write });
    } else if (b.dataset.entry) {
      const entry = journal.entries.find(x => x.id === b.dataset.entry);
      if (entry) openEntryEditor(entry);
    } else if (b.dataset.new) {
      openEventEditor(null, b.dataset.new);
    } else if (b.dataset.day) {
      u.selected = b.dataset.day;
      if (b.dataset.view) u.view = b.dataset.view;
      rerender({ keepScroll: true });
    } else if (b.dataset.view) {
      u.view = b.dataset.view;
      rerender({ keepScroll: true });
    } else if (b.dataset.step) {
      step(Number(b.dataset.step));
    } else if (b.hasAttribute('data-today')) {
      u.selected = localISODate();
      rerender({ keepScroll: true });
    } else if (b.dataset.filter) {
      const hidden = new Set(u.hidden);
      if (hidden.has(b.dataset.filter)) hidden.delete(b.dataset.filter); else hidden.add(b.dataset.filter);
      u.hidden = [...hidden];
      rerender({ keepScroll: true });
    } else if (b.dataset.actionCal === 'categories') {
      openCategoryEditor();
    }
  });
  // Start the day view at 7 AM, or just before the first event.
  const ds = root.querySelector('[data-scroll-day]');
  if (ds) {
    const first = occurrences(parseLocalDate(u.selected), parseLocalDate(u.selected)).find(o => !o.event.allDay);
    ds.scrollTop = Math.max(0, ((first ? first.startMin / 60 : 7) - 0.5) * HOUR);
  }
  // Swipe left or right on the month grid to change month.
  const grid = root.querySelector('.mgrid, .week, .dgrid');
  if (grid) {
    let x0 = null, y0 = null;
    grid.addEventListener('touchstart', ev => { x0 = ev.touches[0].clientX; y0 = ev.touches[0].clientY; }, { passive: true });
    grid.addEventListener('touchend', ev => {
      if (x0 == null) return;
      const dx = ev.changedTouches[0].clientX - x0, dy = ev.changedTouches[0].clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
    }, { passive: true });
  }
}
