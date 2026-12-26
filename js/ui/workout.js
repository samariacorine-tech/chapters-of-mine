// Fitness sheets: exercise details, the exercise picker, custom exercises, routines and the workout logger.
import { esc, $, localISODate, parseLocalDate } from '../util.js';
import { icon } from '../sections.js';
import { render } from '../state.js';
import { MUSCLES, GROUPS, EQUIPMENT, difficultyOf, suggestion } from '../exercises.js';
import { demoSVG, animateDemos, motionReduced } from '../demos.js';
import { anatomyPair, levelsFor } from '../anatomy.js';
import { fitness, allExercises, exerciseById, exerciseName, exercisesFor, saveCustomExercise, deleteCustomExercise, exerciseUse,
  newRoutine, saveRoutine, deleteRoutine, saveWorkout, deleteWorkout, lastTime, trend, workoutSummary } from '../fitness.js';
import { openSheet, confirmDialog, toast } from './dialogs.js';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const unit = () => fitness.settings.unit;
const fmtDate = iso => parseLocalDate(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
export const setsLabel = sets => {
  if (!sets.length) return '';
  const same = sets.every(s => s.reps === sets[0].reps && s.weight === sets[0].weight);
  const one = s => `${s.reps ?? '?'}${s.weight ? ` \u00D7 ${s.weight} ${unit()}` : ''}`;
  return same ? `${sets.length} \u00D7 ${one(sets[0])}`.replace(/^(\d+) \u00D7 (\S+) \u00D7/, '$1 \u00D7 $2 @') : sets.map(one).join(', ');
};

const muscleNames = list => list.map(m => MUSCLES[m]?.name || m).join(', ');
const restLabel = sec => !sec ? 'No rest needed' : sec < 60 ? `${sec} seconds` : sec % 60 ? `${Math.floor(sec / 60)} min ${sec % 60} sec` : `${sec / 60} ${sec === 60 ? 'minute' : 'minutes'}`;
const planLabel = g => g.unit === 'minutes' ? `${g.amount} minutes` : `${g.sets} sets of ${g.amount}${g.unit === 'seconds' ? ' seconds' : ''}`;

/** The moving demonstration with a pause button. */
export function demoBlock(e) {
  const svg = demoSVG(e.id, `Demonstration of ${e.name}`);
  if (!svg) return '';
  const still = motionReduced();
  return `<figure class="demo-card">
      ${svg.replace('<svg class="demo"', `<svg class="demo" data-paused="${still ? '1' : '0'}"`)}
      <figcaption><span>Demonstration</span><button class="text-btn small" data-demo-toggle aria-pressed="${!still}">${still ? 'Play' : 'Pause'}</button></figcaption>
    </figure>`;
}

export function bindDemo(root) {
  animateDemos();
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-demo-toggle]');
    if (!b) return;
    const svg = b.closest('.demo-card').querySelector('svg.demo');
    const playing = svg.dataset.paused !== '1';
    svg.dataset.paused = playing ? '1' : '0';
    b.textContent = playing ? 'Play' : 'Pause';
    b.setAttribute('aria-pressed', String(!playing));
    animateDemos();
  });
}

/** A small line chart of best sets over time (single series, one axis). */
export function trendChart(points) {
  if (points.length < 2) return '<p class="field-note">Log this exercise in two or more workouts to see a trend.</p>';
  const useWeight = points.some(p => p.oneRm != null);
  const vals = points.map(p => useWeight ? (p.oneRm ?? 0) : (p.reps || 0));
  const W = window.innerWidth < 600 ? 340 : 520, H = window.innerWidth < 600 ? 170 : 180, L = 44, R = 14, T = 14, B = 28;
  const min = Math.min(...vals), max = Math.max(...vals);
  const lo = Math.max(0, Math.floor(min - (max - min) * 0.2 - 1)), hi = Math.ceil(max + (max - min) * 0.15 + 1);
  const x = i => L + (W - L - R) * (points.length === 1 ? 0.5 : i / (points.length - 1));
  const y = v => T + (H - T - B) * (1 - (v - lo) / (hi - lo || 1));
  const ticks = [lo, Math.round((lo + hi) / 2), hi];
  const path = vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const label = useWeight ? `Estimated one-rep max (${unit()})` : 'Best reps';
  return `
    <figure class="trend">
      <figcaption>${esc(label)}</figcaption>
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)} over ${points.length} workouts, from ${vals[0]} to ${vals[vals.length - 1]}">
        ${ticks.map(t => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}"/><text class="tick" x="${L - 8}" y="${y(t) + 4}" text-anchor="end">${t}</text>`).join('')}
        <path class="trend-line" d="${path}"/>
        ${points.map((p, i) => `<g class="pt" tabindex="0"><circle cx="${x(i)}" cy="${y(vals[i])}" r="5"/><circle class="hit" cx="${x(i)}" cy="${y(vals[i])}" r="14"/>
          <title>${esc(fmtDate(p.date))}: ${p.reps ?? '?'} reps${p.weight ? ` at ${p.weight} ${unit()}` : ''}${p.oneRm ? ` (about ${p.oneRm} ${unit()} max)` : ''}</title></g>`).join('')}
        <text class="tick" x="${x(0)}" y="${H - 8}" text-anchor="start">${esc(fmtDate(points[0].date))}</text>
        <text class="tick" x="${x(points.length - 1)}" y="${H - 8}" text-anchor="end">${esc(fmtDate(points[points.length - 1].date))}</text>
        <text class="end-label" x="${x(points.length - 1) - 8}" y="${y(vals[vals.length - 1]) - 10}" text-anchor="end">${vals[vals.length - 1]}</text>
      </svg>
      <details class="table-view"><summary>Show as a table</summary>
        <table><thead><tr><th>Date</th><th>Best set</th>${useWeight ? `<th>Est. max</th>` : ''}</tr></thead>
        <tbody>${points.map(p => `<tr><td>${esc(fmtDate(p.date))}</td><td>${p.reps ?? '?'} reps${p.weight ? ` \u00D7 ${p.weight} ${unit()}` : ''}</td>${useWeight ? `<td>${p.oneRm ?? '\u2014'}</td>` : ''}</tr>`).join('')}</tbody></table>
      </details>
    </figure>`;
}

export function openExerciseDetail(id) {
  const e = exerciseById(id);
  if (!e) return;
  const last = lastTime(id);
  openSheet({
    title: e.name, wide: true,
    build(sheet, close) {
      const body = $('.sheet-body', sheet);
      const g = e.builtIn ? suggestion(e) : null;
      const level = difficultyOf(e);
      body.innerHTML = `
        ${demoBlock(e)}
        <div class="ex-detail">
          ${anatomyPair(levelsFor(e), { label: `Muscles worked by ${e.name}` })}
          <div class="ex-info">
            <p class="eyebrow">${esc(e.equipment)}${e.kind !== 'strength' ? ` \u00B7 ${e.kind === 'cardio' ? 'Cardio' : 'Mobility'}` : ''}${level ? ` \u00B7 ${level}` : ''}${e.builtIn ? '' : ' \u00B7 Your exercise'}</p>
            ${g ? `<p><strong>Try:</strong> ${esc(planLabel(g))}${g.rest ? `, resting ${esc(restLabel(g.rest))} between sets` : ''}</p>` : ''}
            <p><span class="mus-key main"></span><strong>Main:</strong> ${esc(muscleNames(e.primary))}</p>
            ${e.secondary.length ? `<p><span class="mus-key"></span><strong>Also works:</strong> ${esc(muscleNames(e.secondary))}</p>` : ''}
            ${last ? `<p class="soft">Last time (${esc(fmtDate(last.date))}): ${esc(setsLabel(last.sets))}</p>` : ''}
          </div>
        </div>
        ${e.steps.length ? `<section class="form-group"><h3>How to do it</h3>
          <ol class="steps">${e.steps.map((s, i) => `<li><span class="step-num">${i + 1}</span><p>${esc(s)}</p></li>`).join('')}</ol></section>` : ''}
        <section class="form-group"><h3>Your progress</h3>${trendChart(trend(id))}</section>
        <p class="field-note">Move gently and stop if anything hurts. Check with a doctor before starting a new program.</p>
        ${e.builtIn ? '' : `<div class="event-actions form-group"><button class="btn" data-act="edit">${icon('pencil', 18)} Edit Exercise</button>
          <button class="btn danger-outline" data-act="delete">${icon('trash', 18)} Delete Exercise</button></div>`}`;
      bindDemo(body);
      sheet.addEventListener('click', async ev => {
        const b = ev.target.closest('[data-act]');
        if (!b) return;
        if (b.dataset.act === 'edit') { close(); openCustomExercise(e); }
        else if (b.dataset.act === 'delete') {
          const use = exerciseUse(id);
          const ok = await confirmDialog({ title: `Delete \u201C${e.name}\u201D?`, message: `${use.routines ? `It will be removed from ${use.routines} ${use.routines === 1 ? 'routine' : 'routines'}. ` : ''}${use.workouts ? 'Logged workouts keep their sets. ' : ''}This cannot be undone.` });
          if (ok) { await deleteCustomExercise(id); close(); render({ keepScroll: true }); toast('Exercise deleted'); }
        }
      });
    }
  });
}

export function openCustomExercise(existing = null) {
  const d = existing ? structuredClone(existing) : { name: '', equipment: 'Body weight', primary: [], secondary: [], steps: [], kind: 'strength' };
  openSheet({
    title: existing ? 'Edit Exercise' : 'New Exercise', wide: true,
    build(sheet, close) {
      const body = $('.sheet-body', sheet);
      $('.sheet-head-end', sheet).innerHTML = `<button class="text-btn strong" data-act="save">Save</button>`;
      const chips = (field) => Object.entries(MUSCLES).map(([k, m]) => `<button class="sym fit${d[field].includes(k) ? ' on' : ''}" aria-pressed="${d[field].includes(k)}" data-mfield="${field}" data-m="${k}">${esc(m.name)}</button>`).join('');
      const draw = () => {
        body.innerHTML = `
          <section class="form-group">
            <label class="field"><span>Name</span><input id="ce-name" type="text" maxlength="80" value="${esc(d.name)}"></label>
            <div class="field-row">
              <label class="field"><span>Equipment</span><select id="ce-eq">${EQUIPMENT.map(x => `<option${d.equipment === x ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
              <label class="field"><span>Type</span><select id="ce-kind">${[['strength', 'Strength'], ['cardio', 'Cardio'], ['mobility', 'Mobility']].map(([k, v]) => `<option value="${k}"${d.kind === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
            </div>
          </section>
          <section class="form-group"><h3>Main muscles</h3><div class="sym-chips">${chips('primary')}</div></section>
          <section class="form-group"><h3>Also works <small class="soft">(optional)</small></h3><div class="sym-chips">${chips('secondary')}</div></section>
          ${anatomyPair(levelsFor(d))}
          <section class="form-group"><h3>Steps <small class="soft">(one per line, optional)</small></h3>
            <label class="field"><span class="sr">Steps</span><textarea id="ce-steps" rows="4">${esc(d.steps.join('\n'))}</textarea></label></section>`;
      };
      body.addEventListener('input', e => {
        if (e.target.id === 'ce-name') d.name = e.target.value;
        else if (e.target.id === 'ce-steps') d.steps = e.target.value.split('\n').map(s => s.trim()).filter(Boolean);
      });
      body.addEventListener('change', e => {
        if (e.target.id === 'ce-eq') d.equipment = e.target.value;
        else if (e.target.id === 'ce-kind') d.kind = e.target.value;
      });
      sheet.addEventListener('click', async e => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.m) {
          const f = b.dataset.mfield, other = f === 'primary' ? 'secondary' : 'primary';
          d[f] = d[f].includes(b.dataset.m) ? d[f].filter(x => x !== b.dataset.m) : [...d[f], b.dataset.m];
          d[other] = d[other].filter(x => x !== b.dataset.m);
          draw();
        } else if (b.dataset.act === 'save') {
          if (!d.name.trim()) { toast('Please name the exercise'); return; }
          if (!d.primary.length) { toast('Please choose at least one main muscle'); return; }
          await saveCustomExercise(d);
          close(); render({ keepScroll: true }); toast('Exercise saved');
        }
      });
      draw();
    }
  });
}

/** Choose exercises. Resolves with the chosen ids. */
export function pickExercises({ multiple = true } = {}) {
  return new Promise(resolve => {
    const chosen = [];
    let result = [];
    openSheet({
      title: 'Add Exercises', wide: true,
      onClose: () => resolve(result),
      build(sheet, close) {
        const body = $('.sheet-body', sheet);
        $('.sheet-head-end', sheet).innerHTML = `<button class="text-btn strong" data-act="done">Add</button>`;
        let muscle = null, text = '';
        const draw = () => {
          const list = exercisesFor({ muscle, text });
          body.querySelector('.pick-list').innerHTML = list.map(e => `
            <li><button class="pick-item" data-ex="${esc(e.id)}" role="checkbox" aria-checked="${chosen.includes(e.id)}">
              <span class="pick-box">${chosen.includes(e.id) ? icon('check', 14) : ''}</span>
              <span class="attach-text"><strong>${esc(e.name)}</strong><small>${esc(muscleNames(e.primary))} \u00B7 ${esc(e.equipment)}</small></span>
            </button></li>`).join('') || '<li class="empty">No exercises match.</li>';
          body.querySelectorAll('[data-pm]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.pm === (muscle || ''))));
        };
        body.innerHTML = `
          <label class="field"><span class="sr">Search exercises</span><input type="search" id="px-q" placeholder="Search exercises or equipment"></label>
          <div class="muscle-chips"><button class="cat-chip" data-pm="" style="--ev:var(--accent)">All</button>
            ${Object.entries(MUSCLES).map(([k, m]) => `<button class="cat-chip" data-pm="${k}" style="--ev:var(--accent)">${esc(m.name)}</button>`).join('')}</div>
          <ul class="pick-list"></ul>`;
        $('#px-q', body).addEventListener('input', e => { text = e.target.value; draw(); });
        sheet.addEventListener('click', e => {
          const b = e.target.closest('button');
          if (!b) return;
          if (b.dataset.pm !== undefined) { muscle = b.dataset.pm || null; draw(); }
          else if (b.dataset.ex) {
            const i = chosen.indexOf(b.dataset.ex);
            if (i >= 0) chosen.splice(i, 1); else { if (!multiple) chosen.length = 0; chosen.push(b.dataset.ex); }
            draw();
          } else if (b.dataset.act === 'done') { result = [...chosen]; close(); }
        });
        draw();
      }
    });
  });
}

export function openRoutineEditor(existing = null) {
  const isNew = !existing;
  const d = existing ? structuredClone(existing) : newRoutine();
  openSheet({
    title: isNew ? 'New Routine' : 'Routine', wide: true,
    build(sheet, close) {
      const body = $('.sheet-body', sheet);
      $('.sheet-head-end', sheet).innerHTML = `<button class="text-btn strong" data-act="save">Save</button>`;
      const draw = () => {
        body.innerHTML = `
          <section class="form-group">
            <label class="field"><span>Routine name</span><input id="r-name" type="text" maxlength="60" value="${esc(d.name)}" placeholder="For example: Lower Body Strength"></label>
            <div><p class="field-note">Days of the week</p>
              <div class="day-pick">${DAYS.map((n, i) => `<button class="${d.days.includes(i) ? 'on' : ''}" aria-pressed="${d.days.includes(i)}" data-day="${i}">${n}</button>`).join('')}</div></div>
          </section>
          <section class="form-group">
            <h3>Exercises</h3>
            ${d.items.length ? `<ol class="routine-items">${d.items.map((it, i) => `
              <li>
                <div class="ri-head">
                  <button class="ri-name" data-info="${esc(it.exerciseId)}">${esc(exerciseName(it.exerciseId))}</button>
                  <span class="ri-move">
                    <button class="round-btn" data-up="${i}" aria-label="Move up" ${i === 0 ? 'disabled' : ''}>${icon('prev', 16, 'style="transform:rotate(90deg)"')}</button>
                    <button class="round-btn" data-down="${i}" aria-label="Move down" ${i === d.items.length - 1 ? 'disabled' : ''}>${icon('next', 16, 'style="transform:rotate(90deg)"')}</button>
                    <button class="round-btn" data-rm="${i}" aria-label="Remove">${icon('close', 16)}</button>
                  </span>
                </div>
                <div class="ri-fields">
                  <label class="field"><span>Sets</span><input type="number" min="1" max="20" inputmode="numeric" data-f="sets" data-i="${i}" value="${it.sets ?? 3}"></label>
                  <label class="field"><span>Reps</span><input type="number" min="0" max="500" inputmode="numeric" data-f="reps" data-i="${i}" value="${it.reps ?? ''}"></label>
                  <label class="field"><span>Weight (${unit()})</span><input type="number" min="0" step="any" inputmode="decimal" data-f="weight" data-i="${i}" value="${it.weight ?? ''}" placeholder="Optional"></label>
                  <label class="field"><span>Rest (sec)</span><input type="number" min="0" max="600" step="5" inputmode="numeric" data-f="restSec" data-i="${i}" value="${it.restSec ?? ''}" placeholder="60"></label>
                </div>
              </li>`).join('')}</ol>` : '<p class="empty">No exercises yet.</p>'}
            <button class="btn" data-act="add">${icon('plus', 16)} Add Exercises</button>
          </section>
          <label class="field"><span>Notes</span><textarea id="r-notes" rows="2" placeholder="Warm-up, rest time, reminders">${esc(d.notes || '')}</textarea></label>
          ${isNew ? '' : `<div class="event-actions form-group"><button class="btn danger-outline" data-act="delete">${icon('trash', 18)} Delete Routine</button></div>`}`;
      };
      body.addEventListener('input', e => {
        const t = e.target;
        if (t.id === 'r-name') d.name = t.value;
        else if (t.id === 'r-notes') d.notes = t.value;
        else if (t.dataset.f) { const v = t.value === '' ? null : Number(t.value); d.items[Number(t.dataset.i)][t.dataset.f] = v; }
      });
      sheet.addEventListener('click', async e => {
        const b = e.target.closest('button');
        if (!b || b.disabled) return;
        if (b.dataset.day) { const n = Number(b.dataset.day); d.days = d.days.includes(n) ? d.days.filter(x => x !== n) : [...d.days, n].sort(); draw(); }
        else if (b.dataset.up) { const i = Number(b.dataset.up); [d.items[i - 1], d.items[i]] = [d.items[i], d.items[i - 1]]; draw(); }
        else if (b.dataset.down) { const i = Number(b.dataset.down); [d.items[i + 1], d.items[i]] = [d.items[i], d.items[i + 1]]; draw(); }
        else if (b.dataset.rm) { d.items.splice(Number(b.dataset.rm), 1); draw(); }
        else if (b.dataset.info) openExerciseDetail(b.dataset.info);
        else if (b.dataset.act === 'add') {
          const ids = await pickExercises();
          for (const id of ids) {
            const ex = exerciseById(id);
            const g = suggestion(ex) || { sets: 3, amount: 10, rest: 60 };
            d.items.push({ exerciseId: id, sets: g.sets, reps: g.amount, weight: null, restSec: g.rest });
          }
          draw();
        } else if (b.dataset.act === 'save') {
          if (!d.items.length) { toast('Please add at least one exercise'); return; }
          await saveRoutine(d);
          close(); render({ keepScroll: true }); toast('Routine saved');
        } else if (b.dataset.act === 'delete') {
          const ok = await confirmDialog({ title: `Delete \u201C${existing.name}\u201D?`, message: 'The routine is removed. Workouts you already logged with it are kept.' });
          if (ok) { await deleteRoutine(existing.id); close(); render({ keepScroll: true }); toast('Routine deleted'); }
        }
      });
      draw();
    }
  });
}

/** The workout logger. Progress is saved as you go, so leaving never loses sets. */
export function openWorkout(workout) {
  const w = structuredClone(workout);
  let dirty = false;
  const persist = async () => { await saveWorkout(w); dirty = false; };
  openSheet({
    title: w.name, wide: true,
    onClose: async () => { if (dirty) await persist(); render({ keepScroll: true }); },
    build(sheet, close) {
      const body = $('.sheet-body', sheet);
      $('[data-sheet="cancel"]', sheet).textContent = 'Close';
      $('.sheet-head-end', sheet).innerHTML = w.finishedAt ? `<button class="text-btn strong" data-act="save">Save</button>` : `<button class="text-btn strong" data-act="finish">Finish</button>`;
      const draw = () => {
        const s = workoutSummary(w);
        body.innerHTML = `
          <div class="wk-top">
            <label class="field"><span>Name</span><input id="wk-name" type="text" maxlength="60" value="${esc(w.name)}"></label>
            <label class="field narrow"><span>Date</span><input id="wk-date" type="date" value="${esc(w.date)}" max="${localISODate()}"></label>
          </div>
          <p class="soft wk-sum">${s.sets} ${s.sets === 1 ? 'set' : 'sets'} done${s.volume ? ` \u00B7 ${s.volume.toLocaleString()} ${unit()} lifted` : ''}${w.finishedAt && s.minutes ? ` \u00B7 ${s.minutes} min` : ''}</p>
          ${w.items.map((it, i) => {
            const ex = exerciseById(it.exerciseId);
            const last = lastTime(it.exerciseId, w.id);
            return `
            <section class="wk-ex">
              <div class="ri-head">
                <button class="ri-name" data-info="${esc(it.exerciseId)}">${esc(ex?.name || it.name || 'Removed exercise')}</button>
                <button class="round-btn" data-rmex="${i}" aria-label="Remove exercise">${icon('trash', 16)}</button>
              </div>
              ${last || it.restSec ? `<p class="field-note">${last ? `Last time: ${esc(setsLabel(last.sets))}` : ''}${last && it.restSec ? ' \u00B7 ' : ''}${it.restSec ? `Rest ${esc(restLabel(it.restSec))} between sets` : ''}</p>` : ''}
              <div class="set-grid">
                <span>Set</span><span>Reps</span><span>${esc(unit())}</span><span>Done</span><span></span>
                ${it.sets.map((st, j) => `
                  <span class="set-n">${j + 1}</span>
                  <input type="number" min="0" inputmode="numeric" aria-label="Reps, set ${j + 1}" data-ex="${i}" data-set="${j}" data-k="reps" value="${st.reps ?? ''}">
                  <input type="number" min="0" step="any" inputmode="decimal" aria-label="Weight, set ${j + 1}" data-ex="${i}" data-set="${j}" data-k="weight" value="${st.weight ?? ''}">
                  <button class="ev-check${st.done ? '' : ''}" role="checkbox" aria-checked="${!!st.done}" aria-label="Set ${j + 1} done" data-done-ex="${i}" data-done-set="${j}" style="--ev:var(--accent)">${st.done ? icon('check', 16) : ''}</button>
                  <button class="round-btn small-x" data-rmset="${i}:${j}" aria-label="Remove set ${j + 1}" ${it.sets.length === 1 ? 'disabled' : ''}>${icon('close', 14)}</button>`).join('')}
              </div>
              <button class="text-btn" data-addset="${i}">${icon('plus', 15)} Add Set</button>
            </section>`;
          }).join('')}
          <button class="btn" data-act="addex">${icon('plus', 16)} Add Exercise</button>
          <label class="field"><span>Notes</span><textarea id="wk-notes" rows="2" placeholder="How it felt">${esc(w.notes || '')}</textarea></label>
          <div class="event-actions form-group">
            ${w.finishedAt ? '' : '<p class="field-note">Your sets are saved as you go. Tap Finish when you are done.</p>'}
            <button class="btn danger-outline" data-act="delete">${icon('trash', 18)} Delete Workout</button>
          </div>`;
      };
      body.addEventListener('input', e => {
        const t = e.target;
        if (t.id === 'wk-name') w.name = t.value;
        else if (t.id === 'wk-notes') w.notes = t.value;
        else if (t.dataset.k) w.items[Number(t.dataset.ex)].sets[Number(t.dataset.set)][t.dataset.k] = t.value;
        dirty = true;
      });
      body.addEventListener('change', async e => {
        if (e.target.id === 'wk-date' && e.target.value) w.date = e.target.value;
        await persist();
      });
      sheet.addEventListener('click', async e => {
        const b = e.target.closest('button');
        if (!b || b.disabled) return;
        if (b.dataset.doneEx !== undefined) {
          const st = w.items[Number(b.dataset.doneEx)].sets[Number(b.dataset.doneSet)];
          st.done = !st.done;
          await persist(); draw();
        } else if (b.dataset.addset !== undefined) {
          const sets = w.items[Number(b.dataset.addset)].sets;
          const prev = sets[sets.length - 1] || {};
          sets.push({ reps: prev.reps ?? '', weight: prev.weight ?? '', done: false });
          await persist(); draw();
        } else if (b.dataset.rmset) {
          const [i, j] = b.dataset.rmset.split(':').map(Number);
          w.items[i].sets.splice(j, 1); await persist(); draw();
        } else if (b.dataset.rmex !== undefined) {
          const i = Number(b.dataset.rmex);
          const ok = await confirmDialog({ title: 'Remove this exercise?', message: `${exerciseName(w.items[i].exerciseId)} and its sets will be removed from this workout.`, confirm: 'Remove' });
          if (ok) { w.items.splice(i, 1); await persist(); draw(); }
        } else if (b.dataset.info) openExerciseDetail(b.dataset.info);
        else if (b.dataset.act === 'addex') {
          const ids = await pickExercises();
          for (const id of ids) w.items.push({ exerciseId: id, sets: [{ reps: '', weight: '', done: false }] });
          if (ids.length) { await persist(); draw(); }
        } else if (b.dataset.act === 'finish' || b.dataset.act === 'save') {
          if (!w.items.length) { toast('Add an exercise first, or delete this workout'); return; }
          if (!w.finishedAt) w.finishedAt = new Date().toISOString();
          await persist();
          const s = workoutSummary(w);
          close();
          toast(b.dataset.act === 'finish' ? `Workout complete: ${s.sets} ${s.sets === 1 ? 'set' : 'sets'}. Well done!` : 'Workout saved');
        } else if (b.dataset.act === 'delete') {
          const ok = await confirmDialog({ title: 'Delete this workout?', message: `${w.name} on ${fmtDate(w.date)} and all its sets will be removed. This cannot be undone.` });
          if (ok) { dirty = false; await deleteWorkout(w.id); close(); toast('Workout deleted'); }
        }
      });
      draw();
    }
  });
}
