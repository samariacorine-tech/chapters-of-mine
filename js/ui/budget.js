// Budget: paychecks, a plan for every cent, and a monthly summary.
import { esc, roman, $, localISODate, parseLocalDate, uid } from '../util.js';
import { sectionIndex, icon } from '../sections.js';
import { state, render as rerender } from '../state.js';
import { budget, CURRENCIES, LINE_COLORS, money, toCents, centsToInput, applyPlan, newPaycheck, assigned, leftToAssign,
  savePaycheck, deletePaycheck, paychecksIn, monthSummary, saveBudgetSettings } from '../budget.js';
import { openSheet, confirmDialog, toast } from './dialogs.js';

const monthOf = iso => iso.slice(0, 7);
const shiftMonth = (m, n) => { const [y, mo] = m.split('-').map(Number); const d = new Date(y, mo - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const monthName = m => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }); };
const fmt = iso => parseLocalDate(iso).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

function ui() {
  if (!state.ui.budget) state.ui.budget = { month: monthOf(localISODate()) };
  return state.ui.budget;
}

function leftNote(left) {
  if (left === 0) return `<span class="left ok">${icon('check', 14)} Every cent has a job</span>`;
  if (left > 0) return `<span class="left todo">${esc(money(left))} left to plan</span>`;
  return `<span class="left over">Over by ${esc(money(-left))}</span>`;
}

function paycheckCard(p) {
  const asg = assigned(p), pct = p.amount ? Math.min(100, Math.round(asg / p.amount * 100)) : 0;
  const done = p.lines.filter(l => l.done).length;
  return `
    <button class="pay-card" data-paycheck="${esc(p.id)}">
      <span class="pay-top"><span><strong>${esc(p.source || 'Paycheck')}</strong><small>${esc(fmt(p.date))}</small></span><span class="pay-amt">${esc(money(p.amount))}</span></span>
      <span class="meter-bar"><i style="width:${pct}%"></i></span>
      <span class="pay-foot">${leftNote(leftToAssign(p))}<small>${p.lines.length ? `${done} of ${p.lines.length} done` : 'No plan yet'}</small></span>
    </button>`;
}

export function render() {
  const u = ui();
  const s = monthSummary(u.month);
  const list = paychecksIn(u.month);
  const max = Math.max(1, ...s.categories.map(c => c.amount));
  return `
    <section class="budget">
      <header class="page-head">
        <p class="eyebrow">Chapter ${roman(sectionIndex('budget') + 1)}</p>
        <h1 class="display">Budget</h1>
        <p class="motto">Every cent with a purpose.</p>
      </header>
      <div class="day-nav">
        <button class="round-btn" data-month="-1" aria-label="Previous month">${icon('prev', 18)}</button>
        <div class="todo-date"><strong>${esc(monthName(u.month))}</strong><small>${plural(s.count, 'paycheck')}</small></div>
        <button class="round-btn" data-month="1" aria-label="Next month">${icon('next', 18)}</button>
        ${u.month !== monthOf(localISODate()) ? '<button class="btn small" data-month="0">This Month</button>' : ''}
      </div>
      <div class="meters budget-meters">
        <div class="meter"><span class="meter-label">Income</span><strong>${esc(money(s.income))}</strong></div>
        <div class="meter"><span class="meter-label">Planned</span><strong>${esc(money(s.assigned))}</strong></div>
        <div class="meter${s.left < 0 ? ' warn' : ''}"><span class="meter-label">${s.left < 0 ? 'Over plan' : 'Left to plan'}</span><strong>${esc(money(Math.abs(s.left)))}</strong></div>
      </div>
      <div class="cycle-actions budget-actions">
        <button class="btn primary" data-new-paycheck>${icon('plus', 16)} Add a Paycheck</button>
        <button class="btn" data-edit-plan>${icon('pencil', 16)} Edit My Plan</button>
      </div>
      <section class="fit-card">
        <h2>Paychecks</h2>
        ${list.length ? `<div class="pay-list">${list.map(paycheckCard).join('')}</div>` : `<p class="soft">No paychecks logged for ${esc(monthName(u.month))}. Tap Add a Paycheck when you get paid.</p>`}
      </section>
      ${s.categories.length ? `
      <section class="fit-card">
        <h2>Where it goes this month</h2>
        <ul class="cat-bars">
          ${s.categories.map(c => `
            <li title="${esc(c.name)}: ${esc(money(c.amount))} planned, ${esc(money(c.done))} done">
              <span class="cat-name"><i style="background:${esc(c.color)}"></i>${esc(c.name)}</span>
              <span class="cat-track"><b style="width:${Math.max(1, Math.round(c.amount / max * 100))}%;background:${esc(c.color)}"></b></span>
              <span class="cat-amt">${esc(money(c.amount))}<small>${s.income ? ` \u00B7 ${Math.round(c.amount / s.income * 100)}%` : ''}</small></span>
            </li>`).join('')}
        </ul>
      </section>` : ''}
    </section>`;
}

export function bind(root) {
  const u = ui();
  root.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.month !== undefined) { u.month = d.month === '0' ? monthOf(localISODate()) : shiftMonth(u.month, Number(d.month)); rerender({ keepScroll: true }); }
    else if (d.newPaycheck !== undefined) openPaycheck(null, u.month === monthOf(localISODate()) ? localISODate() : `${u.month}-01`);
    else if (d.paycheck) openPaycheck(budget.paychecks.find(p => p.id === d.paycheck));
    else if (d.editPlan !== undefined) openPlanEditor();
  });
}

// ---------- Paycheck sheet ----------

export function openPaycheck(existing = null, date) {
  const isNew = !existing;
  const p = existing ? structuredClone(existing) : newPaycheck(date);
  let filled = !isNew || p.lines.length > 0;
  openSheet({
    title: isNew ? 'New Paycheck' : 'Paycheck', wide: true,
    beforeClose: async () => {
      if (isNew ? !p.amount && !p.lines.length : JSON.stringify(p) === JSON.stringify(existing)) return true;
      return confirmDialog({ title: 'Leave without saving?', message: 'Your changes to this paycheck will be lost.', confirm: 'Leave', cancel: 'Keep Editing' });
    },
    build(sheet, close) {
      const body = $('.sheet-body', sheet);
      $('.sheet-head-end', sheet).innerHTML = `<button class="text-btn strong" data-act="save">Save</button>`;
      const summary = () => {
        const left = leftToAssign(p);
        const el = $('#pc-left', body);
        if (!el) return;
        el.className = `pc-left ${left === 0 ? 'ok' : left > 0 ? 'todo' : 'over'}`;
        el.innerHTML = `
          <div><strong>${left === 0 ? 'Every cent has a job' : left > 0 ? `${esc(money(left))} left to plan` : `Over by ${esc(money(-left))}`}</strong>
          <small>${esc(money(assigned(p)))} planned of ${esc(money(p.amount))}</small></div>
          ${left > 0 && p.lines.length ? `<label class="field rest-to"><span class="sr">Put the rest in</span><select id="pc-rest"><option value="">Put the rest in\u2026</option>${p.lines.map(l => `<option value="${esc(l.id)}">${esc(l.name || 'Unnamed')}</option>`).join('')}</select></label>` : ''}`;
        body.querySelectorAll('[data-pct]').forEach(x => {
          const l = p.lines.find(y => y.id === x.dataset.pct);
          x.textContent = p.amount && l ? `${Math.round((l.amount || 0) / p.amount * 1000) / 10}%` : '';
        });
      };
      const draw = () => {
        body.innerHTML = `
          <section class="form-group">
            <div class="field-row">
              <label class="field"><span>Amount received</span><input id="pc-amount" type="text" inputmode="decimal" value="${esc(centsToInput(p.amount || null))}" placeholder="0.00"></label>
              <label class="field"><span>Date</span><input id="pc-date" type="date" value="${esc(p.date)}"></label>
            </div>
            <label class="field"><span>From</span><input id="pc-source" type="text" maxlength="60" value="${esc(p.source)}" placeholder="For example: Main job"></label>
          </section>
          <div id="pc-left" class="pc-left"></div>
          <section class="form-group">
            <div class="well-log-head"><h3>Where each cent goes</h3>
              <button class="btn small" data-act="fill">${icon('repeat', 16)} ${p.lines.length ? 'Start Over from My Plan' : 'Use My Plan'}</button></div>
            ${p.lines.length ? `<ul class="pc-lines">${p.lines.map((l, i) => `
              <li>
                <button class="ev-check" role="checkbox" aria-checked="${!!l.done}" aria-label="${esc(l.name || 'Line')} paid or moved" data-done="${i}" style="--ev:${esc(l.color)}">${l.done ? icon('check', 14) : ''}</button>
                <label class="field"><span class="sr">Category</span><input type="text" maxlength="40" data-name="${i}" value="${esc(l.name)}" placeholder="Category"></label>
                <label class="field amt"><span class="sr">Amount for ${esc(l.name)}</span><input type="text" inputmode="decimal" data-amt="${i}" value="${esc(centsToInput(l.amount))}" placeholder="0.00"></label>
                <small class="pct" data-pct="${esc(l.id)}"></small>
                <button class="round-btn small-x" data-rm="${i}" aria-label="Remove ${esc(l.name || 'line')}">${icon('close', 14)}</button>
              </li>`).join('')}</ul>` : '<p class="empty small">Enter the amount, then tap Use My Plan, or add your own lines.</p>'}
            <button class="text-btn" data-act="add-line">${icon('plus', 15)} Add a Line</button>
            <p class="field-note">Check a line once that money is paid or moved.</p>
          </section>
          <label class="field"><span>Notes</span><textarea id="pc-notes" rows="2">${esc(p.notes || '')}</textarea></label>
          ${isNew ? '' : `<div class="event-actions form-group"><button class="btn danger-outline" data-act="delete">${icon('trash', 18)} Delete Paycheck</button></div>`}`;
        summary();
      };
      body.addEventListener('input', e => {
        const t = e.target;
        if (t.id === 'pc-amount') {
          p.amount = toCents(t.value) || 0;
          if (!filled && p.amount > 0) { /* plan lines are added on blur, so typing stays smooth */ }
          summary();
        } else if (t.id === 'pc-source') p.source = t.value;
        else if (t.id === 'pc-notes') p.notes = t.value;
        else if (t.dataset.name) p.lines[Number(t.dataset.name)].name = t.value;
        else if (t.dataset.amt) { p.lines[Number(t.dataset.amt)].amount = toCents(t.value) || 0; summary(); }
      });
      body.addEventListener('change', e => {
        const t = e.target;
        if (t.id === 'pc-date' && t.value) p.date = t.value;
        else if (t.id === 'pc-amount' && !filled && p.amount > 0) { p.lines = applyPlan(p.amount); filled = true; draw(); }
        else if (t.dataset.amt) t.value = centsToInput(p.lines[Number(t.dataset.amt)].amount);
        else if (t.id === 'pc-rest' && t.value) {
          const l = p.lines.find(x => x.id === t.value);
          if (l) { l.amount += leftToAssign(p); draw(); }
        }
      });
      sheet.addEventListener('click', async e => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.done !== undefined) { const l = p.lines[Number(b.dataset.done)]; l.done = !l.done; draw(); }
        else if (b.dataset.rm !== undefined) { p.lines.splice(Number(b.dataset.rm), 1); draw(); }
        else if (b.dataset.act === 'add-line') {
          p.lines.push({ id: uid(), name: '', amount: Math.max(0, leftToAssign(p)), color: LINE_COLORS[p.lines.length % LINE_COLORS.length], done: false });
          filled = true; draw();
          body.querySelector(`[data-name="${p.lines.length - 1}"]`)?.focus();
        } else if (b.dataset.act === 'fill') {
          if (p.lines.length && !(await confirmDialog({ title: 'Start over from your plan?', message: 'The lines below will be replaced with your plan.', confirm: 'Start Over', destructive: false }))) return;
          p.lines = applyPlan(p.amount); filled = true; draw();
        } else if (b.dataset.act === 'save') {
          if (!p.amount) { toast('Please enter the amount'); $('#pc-amount', body)?.focus(); return; }
          p.lines = p.lines.filter(l => l.name.trim() || l.amount);
          await savePaycheck(p);
          existing = structuredClone(p);
          close(); rerender({ keepScroll: true });
          const left = leftToAssign(p);
          toast(left === 0 ? 'Saved. Every cent has a job!' : left > 0 ? `Saved. ${money(left)} is still unplanned.` : `Saved. The plan is over by ${money(-left)}.`);
        } else if (b.dataset.act === 'delete') {
          const ok = await confirmDialog({ title: 'Delete this paycheck?', message: `${p.source || 'This paycheck'} of ${money(p.amount)} on ${fmt(p.date)} and its plan will be removed. This cannot be undone.` });
          if (ok) { await deletePaycheck(p.id); existing = structuredClone(p); close(); rerender({ keepScroll: true }); toast('Paycheck deleted'); }
        }
      });
      draw();
    }
  });
}

// ---------- Plan editor ----------

export function openPlanEditor() {
  const plan = structuredClone(budget.settings.plan);
  let currency = budget.settings.currency;
  openSheet({
    title: 'My Plan', wide: true,
    build(sheet, close) {
      const body = $('.sheet-body', sheet);
      $('.sheet-head-end', sheet).innerHTML = `<button class="text-btn strong" data-act="save">Save</button>`;
      const pctTotal = () => plan.filter(l => l.mode === 'percent').reduce((a, l) => a + (Number(l.value) || 0), 0);
      const fixedTotal = () => plan.filter(l => l.mode === 'amount').reduce((a, l) => a + Math.round((Number(l.value) || 0) * 100), 0);
      const totals = () => { const el = $('#plan-total', body); if (el) el.textContent = `Fixed amounts: ${money(fixedTotal())} \u00B7 Percentages: ${Math.round(pctTotal() * 10) / 10}% of each paycheck`; };
      const draw = () => {
        body.innerHTML = `
          <p class="field-note">Your plan fills in each new paycheck. Use a fixed amount, or a percent of the paycheck. You can still change any line on a single paycheck.</p>
          <ul class="plan-lines">${plan.map((l, i) => `
            <li>
              <button class="color-dot" data-color="${i}" style="background:${esc(l.color)}" aria-label="Change color"></button>
              <label class="field"><span class="sr">Category</span><input type="text" maxlength="40" data-name="${i}" value="${esc(l.name)}" placeholder="Category"></label>
              <div class="segmented mini" role="radiogroup" aria-label="Amount or percent">
                <button role="radio" aria-checked="${l.mode === 'amount'}" data-mode="${i}:amount">${esc(money(0).replace(/[\d.,\s]/g, '') || '$')}</button>
                <button role="radio" aria-checked="${l.mode === 'percent'}" data-mode="${i}:percent">%</button>
              </div>
              <label class="field amt"><span class="sr">${l.mode === 'percent' ? 'Percent' : 'Amount'}</span><input type="text" inputmode="decimal" data-val="${i}" value="${l.value ? (l.mode === 'percent' ? l.value : Number(l.value).toFixed(2)) : ''}" placeholder="${l.mode === 'percent' ? '0' : '0.00'}"></label>
              <span class="ri-move">
                <button class="round-btn" data-up="${i}" aria-label="Move up" ${i === 0 ? 'disabled' : ''}>${icon('prev', 14, 'style="transform:rotate(90deg)"')}</button>
                <button class="round-btn" data-rm="${i}" aria-label="Remove ${esc(l.name)}">${icon('close', 14)}</button>
              </span>
            </li>`).join('')}</ul>
          <button class="text-btn" data-act="add">${icon('plus', 15)} Add a Category</button>
          <p class="soft" id="plan-total"></p>
          <label class="field"><span>Currency</span><select id="plan-cur">${Object.entries(CURRENCIES).map(([k, v]) => `<option value="${k}"${currency === k ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
          <p class="field-note">Changing the plan does not change paychecks you already saved.</p>`;
        totals();
      };
      body.addEventListener('input', e => {
        const t = e.target;
        if (t.dataset.name) plan[Number(t.dataset.name)].name = t.value;
        else if (t.dataset.val) { const v = Number(String(t.value).replace(/[^\d.]/g, '')); plan[Number(t.dataset.val)].value = isFinite(v) ? v : 0; totals(); }
      });
      body.addEventListener('change', e => { if (e.target.id === 'plan-cur') { currency = e.target.value; } });
      sheet.addEventListener('click', async e => {
        const b = e.target.closest('button');
        if (!b || b.disabled) return;
        if (b.dataset.color) { const l = plan[Number(b.dataset.color)]; l.color = LINE_COLORS[(LINE_COLORS.indexOf(l.color) + 1) % LINE_COLORS.length]; draw(); }
        else if (b.dataset.mode) { const [i, m] = b.dataset.mode.split(':'); plan[Number(i)].mode = m; plan[Number(i)].value = 0; draw(); }
        else if (b.dataset.up) { const i = Number(b.dataset.up); [plan[i - 1], plan[i]] = [plan[i], plan[i - 1]]; draw(); }
        else if (b.dataset.rm) { plan.splice(Number(b.dataset.rm), 1); draw(); }
        else if (b.dataset.act === 'add') { plan.push({ id: uid(), name: '', color: LINE_COLORS[plan.length % LINE_COLORS.length], mode: 'amount', value: 0 }); draw(); body.querySelector(`[data-name="${plan.length - 1}"]`)?.focus(); }
        else if (b.dataset.act === 'save') {
          if (pctTotal() > 100) { toast('Percentages add up to more than 100%'); return; }
          await saveBudgetSettings({ plan: plan.filter(l => l.name.trim()).map(l => ({ ...l, name: l.name.trim() })), currency });
          close(); rerender({ keepScroll: true }); toast('Plan saved');
        }
      });
      draw();
    }
  });
}
