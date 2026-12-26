// Fitness: today's plan, routines, the exercise library with anatomy, and progress.
import { esc, roman, localISODate, parseLocalDate } from '../util.js';
import { sectionIndex, icon } from '../sections.js';
import { state, render as rerender } from '../state.js';
import { MUSCLES, GROUPS, difficultyOf } from '../exercises.js';
import { anatomySVG, anatomyPair } from '../anatomy.js';
import { fitness, exercisesFor, exerciseName, routinesOn, routineMuscles, startWorkout, saveWorkout, unfinished, finished,
  workoutSummary, workoutsOn, weekly, musclesThisWeek, streak, trend, allExercises, saveFitnessSettings } from '../fitness.js';
import { openExerciseDetail, openCustomExercise, openRoutineEditor, openWorkout, trendChart } from './workout.js';
import { toast } from './dialogs.js';

const TABS = { today: 'Today', routines: 'Routines', exercises: 'Exercises', progress: 'Progress' };
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function ui() {
  if (!state.ui.fitness) state.ui.fitness = { tab: 'today', muscle: null, text: '', trendEx: null };
  return state.ui.fitness;
}

const fmt = (iso, o = { weekday: 'short', month: 'short', day: 'numeric' }) => parseLocalDate(iso).toLocaleDateString(undefined, o);

export async function beginWorkout(routine = null) {
  const open = unfinished();
  if (open && (!routine || open.routineId === routine.id) && open.date === localISODate()) { openWorkout(open); return; }
  const w = await saveWorkout(startWorkout(routine));
  openWorkout(w);
}

function workoutRow(w) {
  const s = workoutSummary(w);
  return `
    <button class="wk-row" data-workout="${esc(w.id)}">
      <span class="wk-date"><small>${esc(fmt(w.date, { weekday: 'short' }))}</small><strong>${parseLocalDate(w.date).getDate()}</strong></span>
      <span class="wk-text"><strong>${esc(w.name)}</strong>
        <small>${s.exercises} ${s.exercises === 1 ? 'exercise' : 'exercises'} \u00B7 ${s.sets} ${s.sets === 1 ? 'set' : 'sets'}${s.volume ? ` \u00B7 ${s.volume.toLocaleString()} ${fitness.settings.unit}` : ''}${s.minutes ? ` \u00B7 ${s.minutes} min` : ''}${w.finishedAt ? '' : ' \u00B7 in progress'}</small></span>
      ${icon('next', 18)}
    </button>`;
}

function todayTab() {
  const today = localISODate();
  const planned = routinesOn(today);
  const done = workoutsOn(today).filter(w => w.finishedAt);
  const open = unfinished();
  const start = parseLocalDate(today); start.setDate(start.getDate() - start.getDay());
  const strip = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const iso = localISODate(d);
    const r = routinesOn(iso), w = workoutsOn(iso).filter(x => x.finishedAt);
    return `<div class="wk-day${iso === today ? ' today' : ''}${w.length ? ' done' : ''}">
      <small>${DAYS[i]}</small><strong>${d.getDate()}</strong>
      <span>${w.length ? icon('check', 14) : r.length ? '<i></i>' : ''}</span></div>`;
  }).join('');
  const recent = finished().slice(0, 6);
  return `
    ${open ? `<div class="wk-active glass"><span>${icon('dumbbell', 22)}</span><p><strong>${esc(open.name)}</strong> is in progress${open.date !== today ? ` from ${esc(fmt(open.date))}` : ''}.</p><button class="btn primary small" data-workout="${esc(open.id)}">Continue</button></div>` : ''}
    <div class="wk-strip" aria-label="This week">${strip}</div>
    <section class="fit-card">
      <h2>Today's plan</h2>
      ${planned.length ? planned.map(r => {
        const did = done.some(w => w.routineId === r.id);
        return `
        <div class="plan-row">
          <div class="plan-anat">${anatomySVG('front', routineMuscles(r))}</div>
          <div class="plan-text">
            <strong>${esc(r.name)}</strong>
            <small>${r.items.length} ${r.items.length === 1 ? 'exercise' : 'exercises'}: ${esc(r.items.slice(0, 4).map(i => exerciseName(i.exerciseId)).join(', '))}${r.items.length > 4 ? '\u2026' : ''}</small>
          </div>
          ${did ? `<span class="plan-done">${icon('check', 16)} Done</span>` : `<button class="btn primary small" data-start="${esc(r.id)}">Start</button>`}
        </div>`;
      }).join('') : `<p class="soft">${fitness.routines.length ? 'No routine planned for today. Rest, or start any workout.' : 'Build a routine to plan your week, or start a workout now.'}</p>`}
      <div class="cycle-actions">
        <button class="btn" data-start="">${icon('plus', 16)} Start an Empty Workout</button>
        ${fitness.routines.length ? '' : `<button class="btn" data-new-routine>${icon('repeat', 16)} Build a Routine</button>`}
      </div>
    </section>
    <section class="fit-card">
      <h2>Recent workouts</h2>
      ${recent.length ? `<div class="wk-list">${recent.map(workoutRow).join('')}</div>` : '<p class="soft">Finished workouts will appear here.</p>'}
    </section>`;
}

function routinesTab() {
  return `
    <div class="fit-actions"><button class="btn primary" data-new-routine>${icon('plus', 16)} New Routine</button></div>
    ${fitness.routines.length ? `<div class="routine-grid">
      ${fitness.routines.map(r => `
        <article class="routine-card">
          <button class="routine-open" data-routine="${esc(r.id)}">
            <span class="routine-anat">${anatomySVG('front', routineMuscles(r))}${anatomySVG('back', routineMuscles(r))}</span>
            <strong>${esc(r.name)}</strong>
            <span class="day-dots">${DAYS.map((n, i) => `<i class="${r.days.includes(i) ? 'on' : ''}" title="${n}">${n[0]}</i>`).join('')}</span>
            <small>${r.items.length} ${r.items.length === 1 ? 'exercise' : 'exercises'} \u00B7 ${r.items.reduce((a, i) => a + (i.sets || 0), 0)} sets</small>
          </button>
          <button class="btn small" data-start="${esc(r.id)}">Start</button>
        </article>`).join('')}
    </div>` : `<div class="jempty"><p class="motto">Plan your week, one routine at a time.</p><p class="soft">A routine is a list of exercises with sets and reps, set to the days you want to train.</p></div>`}`;
}

function exercisesTab() {
  const u = ui();
  const list = exercisesFor({ muscle: u.muscle, text: u.text });
  const levels = u.muscle ? { [u.muscle]: 1 } : {};
  return `
    <div class="lib">
      <div class="lib-anat">
        ${anatomyPair(levels, { interactive: true, selected: u.muscle })}
        <p class="field-note">Tap a muscle to see exercises for it.</p>
      </div>
      <div class="lib-list">
        <div class="lib-tools">
          <label class="field"><span class="sr">Search exercises</span><input type="search" id="x-q" value="${esc(u.text)}" placeholder="Search exercises or equipment"></label>
          <button class="btn" data-new-exercise>${icon('plus', 16)} New Exercise</button>
        </div>
        ${Object.entries(GROUPS).map(([g, grp]) => `
          <div class="muscle-chips"><span class="eyebrow soft">${esc(grp.name)}</span>
            ${grp.muscles.map(m => `<button class="cat-chip" data-muscle-chip="${m}" aria-pressed="${u.muscle === m}" style="--ev:var(--accent)">${esc(MUSCLES[m].name)}</button>`).join('')}
          </div>`).join('')}
        <p class="soft">${u.muscle ? `${list.length} exercises for ${esc(MUSCLES[u.muscle].name.toLowerCase())}` : `${list.length} exercises`}${u.muscle ? ' \u00B7 <button class="text-btn" data-muscle-chip="">Show all</button>' : ''}</p>
        <ul class="ex-list">
          ${list.map(e => `<li><button class="ex-item" data-exercise="${esc(e.id)}">
            <span class="ex-mini">${anatomySVG(e.primary.some(m => MUSCLES[m].side === 'back') && !e.primary.some(m => MUSCLES[m].side === 'front') ? 'back' : 'front', Object.fromEntries([...e.secondary.map(m => [m, 0.35]), ...e.primary.map(m => [m, 1])]))}</span>
            <span class="attach-text"><strong>${esc(e.name)}</strong><small>${esc(e.primary.map(m => MUSCLES[m].name).join(', '))} \u00B7 ${esc(e.equipment)}${e.builtIn ? ` \u00B7 ${difficultyOf(e)}` : ' \u00B7 yours'}</small></span>
            ${icon('next', 18)}
          </button></li>`).join('') || '<li class="empty">No exercises match.</li>'}
        </ul>
      </div>
    </div>`;
}

function progressTab() {
  const u = ui();
  const weeks = weekly(8);
  const thisWeek = weeks[weeks.length - 1];
  const month = finished().filter(w => w.date.slice(0, 7) === localISODate().slice(0, 7)).length;
  const heat = musclesThisWeek();
  const logged = allExercises().filter(e => trend(e.id).length);
  const preferred = [...logged].sort((a, b) => trend(b.id).length - trend(a.id).length)[0];
  const trendEx = u.trendEx && logged.some(e => e.id === u.trendEx) ? u.trendEx : preferred?.id;
  const maxSets = Math.max(1, ...weeks.map(w => w.sets));
  const label = iso => fmt(iso, { month: 'short', day: 'numeric' });
  return `
    <div class="stat-row">
      <div class="meter"><span class="meter-label">This week</span><strong>${thisWeek.workouts}</strong><small class="soft">${thisWeek.workouts === 1 ? 'workout' : 'workouts'}</small></div>
      <div class="meter"><span class="meter-label">This month</span><strong>${month}</strong><small class="soft">${month === 1 ? 'workout' : 'workouts'}</small></div>
      <div class="meter"><span class="meter-label">Streak</span><strong>${streak()}</strong><small class="soft">days in a row</small></div>
      <div class="meter"><span class="meter-label">Sets this week</span><strong>${thisWeek.sets}</strong><small class="soft">${thisWeek.volume ? `${thisWeek.volume.toLocaleString()} ${fitness.settings.unit} lifted` : '&nbsp;'}</small></div>
    </div>
    <section class="fit-card">
      <h2>Muscles worked this week</h2>
      ${Object.keys(heat.totals).length ? `${anatomyPair(heat.levels, { label: 'Muscles worked in the last seven days' })}
        <p class="field-note">Darker means more sets in the last seven days: ${esc(Object.entries(heat.totals).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([m, v]) => `${MUSCLES[m].name} ${Math.round(v)}`).join(', '))}.</p>`
        : '<p class="soft">Finish a workout to see which muscles you worked.</p>'}
    </section>
    <section class="fit-card">
      <h2>Sets per week</h2>
      <div class="vbars" role="img" aria-label="Sets per week for the last eight weeks">
        ${weeks.map((w, i) => `<div class="vbar" title="Week of ${esc(label(w.from))}: ${w.sets} sets, ${w.workouts} workouts" tabindex="0">
          <span class="vbar-val">${w.sets || ''}</span>
          ${w.sets ? `<i style="height:${Math.round(w.sets / maxSets * 100)}%"></i>` : '<i class="zero"></i>'}
          <small>${i === weeks.length - 1 ? 'This wk' : esc(label(w.from))}</small></div>`).join('')}
      </div>
    </section>
    <section class="fit-card">
      <h2>Strength trend</h2>
      ${logged.length ? `
        <label class="field"><span class="sr">Exercise</span><select id="trend-ex">${logged.map(e => `<option value="${esc(e.id)}"${e.id === trendEx ? ' selected' : ''}>${esc(e.name)}</option>`).join('')}</select></label>
        ${trendChart(trend(trendEx))}` : '<p class="soft">Your strength trends appear once you log the same exercise in a few workouts.</p>'}
    </section>
    <div class="set-row unit-row"><span>Weight unit</span>
      <div class="segmented" role="radiogroup" aria-label="Weight unit">
        ${['lb', 'kg'].map(k => `<button role="radio" aria-checked="${fitness.settings.unit === k}" data-unit="${k}">${k === 'lb' ? 'Pounds (lb)' : 'Kilograms (kg)'}</button>`).join('')}
      </div>
    </div>`;
}

export function render() {
  const u = ui();
  const body = { today: todayTab, routines: routinesTab, exercises: exercisesTab, progress: progressTab }[u.tab]();
  return `
    <section class="fitness">
      <header class="page-head">
        <p class="eyebrow">Chapter ${roman(sectionIndex('fitness') + 1)}</p>
        <h1 class="display">Fitness</h1>
        <p class="motto">Strength, one chapter at a time.</p>
      </header>
      <div class="segmented fit-tabs" role="tablist" aria-label="Fitness">
        ${Object.entries(TABS).map(([k, v]) => `<button role="tab" aria-selected="${u.tab === k}" aria-checked="${u.tab === k}" data-tab="${k}">${v}</button>`).join('')}
      </div>
      ${body}
    </section>`;
}

let searchTimer = null;

export function bind(root) {
  const u = ui();
  root.addEventListener('click', async e => {
    const el = e.target.closest('button, [data-muscle]');
    if (!el) return;
    const d = el.dataset;
    if (d.tab) { u.tab = d.tab; rerender({ keepScroll: false }); }
    else if (d.start !== undefined) beginWorkout(d.start ? fitness.routines.find(r => r.id === d.start) : null);
    else if (d.workout) { const w = fitness.workouts.find(x => x.id === d.workout); if (w) openWorkout(w); }
    else if (d.newRoutine !== undefined) openRoutineEditor();
    else if (d.routine) openRoutineEditor(fitness.routines.find(r => r.id === d.routine));
    else if (d.exercise) openExerciseDetail(d.exercise);
    else if (d.newExercise !== undefined) openCustomExercise();
    else if (d.muscle !== undefined || d.muscleChip !== undefined) {
      const m = d.muscle ?? d.muscleChip;
      u.muscle = !m || u.muscle === m ? null : m;
      rerender({ keepScroll: true });
    } else if (d.unit) { await saveFitnessSettings({ unit: d.unit }); rerender({ keepScroll: true }); toast(`Weights in ${d.unit === 'lb' ? 'pounds' : 'kilograms'}`); }
  });
  root.addEventListener('keydown', e => {
    const m = e.target.closest('[data-muscle]');
    if (m && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); m.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
  });
  root.addEventListener('change', e => {
    if (e.target.id === 'trend-ex') { u.trendEx = e.target.value; rerender({ keepScroll: true }); }
  });
  const q = root.querySelector('#x-q');
  q?.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      u.text = q.value;
      const pos = q.selectionStart;
      rerender({ keepScroll: true });
      const again = document.querySelector('#x-q');
      if (again) { again.focus({ preventScroll: true }); again.setSelectionRange(pos, pos); }
    }, 250);
  });
}
