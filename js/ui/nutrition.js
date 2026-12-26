// Nutrition: the day's meals and water, totals against optional goals, and the week at a glance.
import { esc, roman, $, localISODate, parseLocalDate } from '../util.js';
import { sectionIndex, icon } from '../sections.js';
import { state, render as rerender } from '../state.js';
import { nutrition, MEALS, MACROS, newMeal, saveMeal, deleteMeal, mealsOn, waterOn, setWater, totals, week, saveNutritionSettings } from '../nutrition.js';
import { attachmentEditor } from './attachments.js';
import { openSheet, confirmDialog, toast } from './dialogs.js';

function ui() {
  if (!state.ui.nutrition) state.ui.nutrition = { date: localISODate() };
  return state.ui.nutrition;
}

const addDays = (iso, n) => { const d = parseLocalDate(iso); d.setDate(d.getDate() + n); return localISODate(d); };
const dayTitle = iso => {
  const today = localISODate();
  if (iso === today) return 'Today';
  if (iso === addDays(today, -1)) return 'Yesterday';
  return parseLocalDate(iso).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
};

/** Water glasses you tap to fill. */
export function waterGlasses(iso, size = 'normal') {
  const n = waterOn(iso);
  const goal = nutrition.settings.waterGoal || 8;
  const shown = Math.max(goal, n);
  return `
    <div class="water${size === 'small' ? ' small' : ''}" role="group" aria-label="Water, ${n} of ${goal} glasses">
      ${Array.from({ length: shown }, (_, i) => `<button class="glass-btn${i < n ? ' full' : ''}" data-water="${i + 1 === n ? i : i + 1}" data-water-date="${iso}" aria-label="${i < n ? `Remove glass ${i + 1}` : `Add glass ${i + 1}`}"><i></i></button>`).join('')}
      <button class="glass-plus round-btn" data-water="${n + 1}" data-water-date="${iso}" aria-label="Add a glass of water">${icon('plus', 16)}</button>
    </div>`;
}

function meter(label, value, goal, unit = '') {
  const pct = goal ? Math.min(100, Math.round((value || 0) / goal * 100)) : null;
  return `
    <div class="meter">
      <span class="meter-label">${esc(label)}</span>
      <strong>${value == null ? '\u2014' : value.toLocaleString()}${value != null ? unit : ''}${goal ? `<small> / ${goal.toLocaleString()}${unit}</small>` : ''}</strong>
      ${pct != null ? `<span class="meter-bar"><i style="width:${pct}%"></i></span>` : ''}
    </div>`;
}

function mealItem(m) {
  const bits = [m.portion, m.calories != null ? `${m.calories} cal` : '', m.protein != null ? `${m.protein} g protein` : ''].filter(Boolean);
  return `
    <button class="meal" data-meal="${esc(m.id)}">
      <span class="meal-name">${esc(m.name || MEALS[m.mealType].name)}${m.attachments.length ? ` ${icon('clip', 13)}` : ''}</span>
      ${m.ingredients ? `<span class="meal-ing">${esc(m.ingredients)}</span>` : ''}
      ${bits.length ? `<span class="meal-meta">${esc(bits.join(' \u00B7 '))}</span>` : ''}
    </button>`;
}

/** One small bar chart for one measure: a single series, its own scale, and a goal line when one is set. */
function miniChart(w, iso, { title, value, goal, unit, label }) {
  const max = Math.max(goal || 0, ...w.days.map(d => value(d) || 0), 1);
  return `
    <div class="mini-chart">
      <p class="mini-title">${esc(title)}</p>
      <div class="mini-plot" role="group" aria-label="${esc(title)}, last seven days">
        ${goal ? `<span class="mini-goal" style="bottom:${Math.round(goal / max * 100)}%" aria-hidden="true"><em>Goal ${esc(goal.toLocaleString())}</em></span>` : ''}
        ${w.days.map(d => {
          const v = value(d) || 0;
          const day = d.day.toLocaleDateString(undefined, { weekday: 'long' });
          return `<button class="mbar${d.iso === iso ? ' sel' : ''}" data-nday="${d.iso}" aria-label="${esc(day)}: ${esc(label(v))}" title="${esc(day)}: ${esc(label(v))}">
            <span class="mbar-track">${v ? `<i style="height:${Math.max(3, Math.round(v / max * 100))}%"></i>` : ''}</span>
            <small aria-hidden="true">${esc(d.day.toLocaleDateString(undefined, { weekday: 'narrow' }))}</small>
          </button>`;
        }).join('')}
      </div>
    </div>`;
}

function weekCard(iso) {
  const w = week(iso);
  const s = nutrition.settings;
  const calLabel = v => `${v.toLocaleString()} calories`;
  const watLabel = v => `${v} ${v === 1 ? 'glass' : 'glasses'} of water`;
  return `
    <section class="nut-week">
      <h2>The Week</h2>
      <p class="soft">${w.loggedDays ? `${w.loggedDays} of 7 days logged${w.avgCalories != null ? ` \u00B7 about ${w.avgCalories.toLocaleString()} calories a day` : ''}${w.avgWater != null ? ` \u00B7 ${w.avgWater} glasses of water a day` : ''}${w.avgProtein != null ? ` \u00B7 ${w.avgProtein} g protein` : ''}.` : 'No meals logged in these seven days yet.'}</p>
      <div class="mini-charts">
        ${s.showMacros ? miniChart(w, iso, { title: 'Calories', value: d => d.calories, goal: s.calorieGoal, label: calLabel }) : ''}
        ${miniChart(w, iso, { title: 'Water (glasses)', value: d => d.water, goal: s.waterGoal || 8, label: watLabel })}
      </div>
      <details class="chart-table">
        <summary>Show as a table</summary>
        <table>
          <thead><tr><th scope="col">Day</th>${s.showMacros ? '<th scope="col">Calories</th><th scope="col">Protein</th>' : ''}<th scope="col">Water</th></tr></thead>
          <tbody>${w.days.map(d => `<tr><th scope="row">${esc(d.day.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }))}</th>${s.showMacros ? `<td>${d.calories != null ? d.calories.toLocaleString() : '\u2013'}</td><td>${d.protein != null ? `${d.protein} g` : '\u2013'}</td>` : ''}<td>${d.water}</td></tr>`).join('')}</tbody>
        </table>
      </details>
    </section>`;
}

export function render() {
  const u = ui();
  const s = nutrition.settings;
  const t = totals(u.date);
  const meals = mealsOn(u.date);
  return `
    <section class="nutrition">
      <header class="page-head cal-head">
        <div>
          <p class="eyebrow">Chapter ${roman(sectionIndex('nutrition') + 1)}</p>
          <h1 class="display">Nutrition</h1>
          <p class="motto">Nourish the life you are building.</p>
        </div>
        <button class="btn" data-goals>${icon('gear', 18)} Goals</button>
      </header>

      <div class="cal-nav nut-nav">
        <button class="round-btn" data-nstep="-1" aria-label="Previous day">${icon('prev', 20)}</button>
        <h2 class="cal-title">${esc(dayTitle(u.date))}</h2>
        <button class="round-btn" data-nstep="1" aria-label="Next day" ${u.date >= localISODate() ? 'disabled' : ''}>${icon('next', 20)}</button>
        ${u.date !== localISODate() ? '<button class="btn small" data-ntoday>Today</button>' : ''}
      </div>

      <section class="nut-summary">
        ${s.showMacros ? `<div class="meters">
          ${meter('Calories', t.calories, s.calorieGoal)}
          ${meter('Protein', t.protein, s.proteinGoal, ' g')}
          ${meter('Carbs', t.carbs, s.carbsGoal, ' g')}
          ${meter('Fat', t.fat, s.fatGoal, ' g')}
        </div>` : ''}
        <div class="water-box">
          <p class="meter-label">Water \u00B7 ${t.water} of ${s.waterGoal} glasses (${esc(s.glassSize)})</p>
          ${waterGlasses(u.date)}
        </div>
      </section>

      <div class="meal-sections">
        ${Object.entries(MEALS).map(([k, v]) => {
          const list = meals.filter(m => m.mealType === k);
          const cal = list.reduce((a, m) => a + (m.calories || 0), 0);
          return `
          <section class="meal-section">
            <div class="meal-head">
              <h3>${esc(v.name)}${cal && s.showMacros ? ` <small>${cal} cal</small>` : ''}</h3>
              <button class="btn small" data-add-meal="${k}">${icon('plus', 15)} Add</button>
            </div>
            ${list.length ? list.map(mealItem).join('') : `<p class="empty small">Nothing logged.</p>`}
          </section>`;
        }).join('')}
      </div>

      ${weekCard(u.date)}
    </section>`;
}

export function openMealEditor(existing, { mealType = 'breakfast', date } = {}) {
  const isNew = !existing;
  const draft = existing ? structuredClone(existing) : newMeal(mealType, date || ui().date);
  const att = attachmentEditor(draft.attachments);
  const showMacros = nutrition.settings.showMacros;
  let saved = false;
  openSheet({
    title: isNew ? `Add to ${MEALS[draft.mealType].name}` : MEALS[draft.mealType].name,
    wide: true,
    onClose: () => att.dispose(saved),
    build(sheet, close) {
      const body = $('.sheet-body', sheet);
      $('.sheet-head-end', sheet).innerHTML = `<button class="text-btn strong" data-act="save">Save</button>`;
      const val = v => v == null ? '' : v;
      const draw = () => {
        body.innerHTML = `
          <section class="form-group">
            <label class="field"><span>What did you have?</span><input id="m-name" type="text" value="${esc(draft.name)}" maxlength="120" placeholder="For example: oatmeal with berries" autocapitalize="sentences"></label>
            <div class="segmented" role="radiogroup" aria-label="Meal">
              ${Object.entries(MEALS).map(([k, v]) => `<button role="radio" aria-checked="${draft.mealType === k}" data-type="${k}">${esc(v.name)}</button>`).join('')}
            </div>
            <div class="field-row">
              <label class="field"><span>Date</span><input id="m-date" type="date" value="${esc(draft.date)}" max="${localISODate()}"></label>
              <label class="field"><span>Portion</span><input id="m-portion" type="text" value="${esc(draft.portion)}" maxlength="60" placeholder="1 bowl, 2 slices"></label>
            </div>
            <label class="field"><span>Ingredients</span><textarea id="m-ing" rows="2" placeholder="Optional">${esc(draft.ingredients)}</textarea></label>
          </section>
          ${showMacros ? `<section class="form-group">
            <h3>Calories and macros <small class="soft">(optional)</small></h3>
            <div class="field-row macros">
              ${Object.entries(MACROS).map(([k, v]) => `<label class="field"><span>${esc(v.name)}${v.unit ? ` (${v.unit})` : ''}</span><input type="number" inputmode="decimal" min="0" step="any" data-macro="${k}" value="${esc(val(draft[k]))}"></label>`).join('')}
            </div>
          </section>` : ''}
          <section class="form-group">
            <label class="field"><span>Notes</span><textarea id="m-notes" rows="2" placeholder="How you felt, where you ate">${esc(draft.notes)}</textarea></label>
          </section>
          <section class="form-group"><h3>Food Photos</h3>${att.html()}</section>
          ${isNew ? '' : `<section class="form-group event-actions">
            <button class="btn" data-act="again">${icon('repeat', 18)} Log This Again Today</button>
            <button class="btn danger-outline" data-act="delete">${icon('trash', 18)} Delete</button></section>`}`;
        att.afterDraw(body);
      };
      body.addEventListener('input', e => {
        const t = e.target;
        if (t.id === 'm-name') draft.name = t.value;
        else if (t.id === 'm-portion') draft.portion = t.value;
        else if (t.id === 'm-ing') draft.ingredients = t.value;
        else if (t.id === 'm-notes') draft.notes = t.value;
        else if (t.dataset.macro) draft[t.dataset.macro] = t.value;
      });
      body.addEventListener('change', async e => {
        if (e.target.id === 'm-date' && e.target.value) draft.date = e.target.value;
        else if (await att.change(e)) draw();
      });
      sheet.addEventListener('click', async e => {
        const b = e.target.closest('button');
        if (!b) return;
        const r = await att.click(e);
        if (r === true) { draw(); return; }
        if (r) return;
        if (b.dataset.type) { draft.mealType = b.dataset.type; sheet.querySelectorAll('[data-type]').forEach(x => x.setAttribute('aria-checked', String(x === b))); }
        else if (b.dataset.act === 'save') {
          if (!draft.name.trim() && !draft.ingredients.trim() && !att.list.length) { toast('Please write what you had'); $('#m-name', body)?.focus(); return; }
          draft.attachments = att.list;
          try { await saveMeal(draft); saved = true; await att.commit(); }
          catch (err) { console.warn(err); toast('This meal could not be saved. Please try again.'); return; }
          close(); rerender({ keepScroll: true }); toast('Meal saved');
        } else if (b.dataset.act === 'again') {
          const copy = { ...structuredClone(existing), id: newMeal().id, date: localISODate(), created: null, attachments: existing.attachments.filter(a => a.fromFiles) };
          await saveMeal(copy);
          saved = true; close(); ui().date = localISODate(); rerender(); toast('Logged again for today');
        } else if (b.dataset.act === 'delete') {
          const ok = await confirmDialog({ title: 'Delete this meal?', message: `\u201C${existing.name || MEALS[existing.mealType].name}\u201D will be removed${existing.attachments.length ? ' with its photos' : ''}. This cannot be undone.` });
          if (ok) { await deleteMeal(existing.id); saved = true; close(); rerender({ keepScroll: true }); toast('Meal deleted'); }
        }
      });
      draw();
    }
  });
}

function goalsSheet() {
  const s = { ...nutrition.settings };
  openSheet({
    title: 'Nutrition Goals',
    build(sheet, close) {
      const body = $('.sheet-body', sheet);
      $('.sheet-head-end', sheet).innerHTML = `<button class="text-btn strong" data-act="save">Save</button>`;
      const v = x => x == null ? '' : x;
      body.innerHTML = `
        <section class="form-group">
          <h3>Water</h3>
          <div class="field-row">
            <label class="field"><span>Glasses a day</span><input type="number" id="g-water" min="1" max="30" inputmode="numeric" value="${s.waterGoal}"></label>
            <label class="field"><span>Glass size</span><input type="text" id="g-size" maxlength="20" value="${esc(s.glassSize)}"></label>
          </div>
        </section>
        <section class="form-group">
          <label class="switch-row"><span>Track calories and macros</span><input type="checkbox" class="switch" id="g-macros"${s.showMacros ? ' checked' : ''}></label>
          <p class="field-note">Goals are optional. Leave a box empty for no goal.</p>
          <div class="field-row macros">
            <label class="field"><span>Calories</span><input type="number" min="0" inputmode="numeric" id="g-cal" value="${v(s.calorieGoal)}"></label>
            <label class="field"><span>Protein (g)</span><input type="number" min="0" inputmode="numeric" id="g-pro" value="${v(s.proteinGoal)}"></label>
            <label class="field"><span>Carbs (g)</span><input type="number" min="0" inputmode="numeric" id="g-carb" value="${v(s.carbsGoal)}"></label>
            <label class="field"><span>Fat (g)</span><input type="number" min="0" inputmode="numeric" id="g-fat" value="${v(s.fatGoal)}"></label>
          </div>
        </section>`;
      const n = id => { const x = $(id, body).value; return x === '' ? null : Math.max(0, Math.round(Number(x))) || null; };
      sheet.addEventListener('click', async e => {
        if (!e.target.closest('[data-act="save"]')) return;
        await saveNutritionSettings({
          waterGoal: Math.max(1, Math.min(30, n('#g-water') || 8)), glassSize: $('#g-size', body).value.trim() || '8 oz',
          showMacros: $('#g-macros', body).checked,
          calorieGoal: n('#g-cal'), proteinGoal: n('#g-pro'), carbsGoal: n('#g-carb'), fatGoal: n('#g-fat')
        });
        close(); rerender({ keepScroll: true }); toast('Goals saved');
      });
    }
  });
}

/** Shared tap handling for water glasses (also used on Home and in the Calendar). */
export async function handleWaterClick(b) {
  if (b.dataset.water === undefined) return false;
  await setWater(b.dataset.waterDate, Number(b.dataset.water));
  return true;
}

export function bind(root) {
  const u = ui();
  root.addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (await handleWaterClick(b)) rerender({ keepScroll: true });
    else if (b.dataset.addMeal) openMealEditor(null, { mealType: b.dataset.addMeal });
    else if (b.dataset.meal) { const m = nutrition.meals.find(x => x.id === b.dataset.meal); if (m) openMealEditor(m); }
    else if (b.dataset.nstep) { const next = addDays(u.date, Number(b.dataset.nstep)); if (next <= localISODate()) { u.date = next; rerender({ keepScroll: true }); } }
    else if (b.hasAttribute('data-ntoday')) { u.date = localISODate(); rerender({ keepScroll: true }); }
    else if (b.dataset.nday) { u.date = b.dataset.nday; rerender({ keepScroll: true }); }
    else if (b.hasAttribute('data-goals')) goalsSheet();
  });
}
