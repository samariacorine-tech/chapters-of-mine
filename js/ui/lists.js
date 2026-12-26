// My Lists: today's to-do list, the grocery list and things to buy.
import { esc, roman, $, localISODate, parseLocalDate } from '../util.js';
import { sectionIndex, icon } from '../sections.js';
import { state, render as rerender } from '../state.js';
import { lists, GROCERY_CATS, guessCategory, newTodo, saveTodo, deleteTodo, todosOn, unfinishedBefore,
  newItem, saveItem, deleteItem, itemsIn, clearChecked } from '../lists.js';
import { money, toCents, centsToInput } from '../budget.js';
import { openSheet, confirmDialog, toast } from './dialogs.js';

const TABS = { todo: 'To-Do', grocery: 'Groceries', buy: 'To Buy' };
const addDays = (iso, n) => { const d = parseLocalDate(iso); d.setDate(d.getDate() + n); return localISODate(d); };
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const timeLabel = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return new Date(2000, 0, 1, h, m).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); };

function ui() {
  if (!state.ui.lists) state.ui.lists = { tab: 'todo', date: localISODate() };
  return state.ui.lists;
}

export function todoRow(t, { compact = false } = {}) {
  return `
    <li class="todo${t.done ? ' done' : ''}">
      <button class="ev-check" role="checkbox" aria-checked="${t.done}" aria-label="${esc(t.text)}: ${t.done ? 'done' : 'not done'}" data-todo-done="${esc(t.id)}" style="--ev:var(--accent)">${t.done ? icon('check', 15) : ''}</button>
      <button class="todo-text" data-todo="${esc(t.id)}"><span>${esc(t.text)}</span>${!compact && (t.time || t.note) ? `<small>${esc([timeLabel(t.time), t.note].filter(Boolean).join(' \u00B7 '))}</small>` : compact && t.time ? `<small>${esc(timeLabel(t.time))}</small>` : ''}</button>
    </li>`;
}

function todoTab() {
  const u = ui();
  const today = localISODate();
  const list = todosOn(u.date);
  const done = list.filter(t => t.done).length;
  const late = u.date === today ? unfinishedBefore(today) : [];
  const d = parseLocalDate(u.date);
  const title = u.date === today ? 'Today' : u.date === addDays(today, 1) ? 'Tomorrow' : u.date === addDays(today, -1) ? 'Yesterday' : d.toLocaleDateString(undefined, { weekday: 'long' });
  return `
    <div class="day-nav">
      <button class="round-btn" data-day="-1" aria-label="Previous day">${icon('prev', 18)}</button>
      <div class="todo-date"><strong>${esc(title)}</strong><small>${esc(d.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }))}</small></div>
      <button class="round-btn" data-day="1" aria-label="Next day">${icon('next', 18)}</button>
      ${u.date !== today ? '<button class="btn small" data-day="0">Today</button>' : ''}
    </div>
    ${late.length ? `<div class="wk-active"><span>${icon('clock', 20)}</span><p>${plural(late.length, 'unfinished task')} from earlier days.</p><button class="btn small primary" data-carry>Move to Today</button></div>` : ''}
    <section class="list-card">
      <form class="quick-add" data-add="todo">
        <label class="field"><span class="sr">New task</span><input name="text" type="text" maxlength="140" placeholder="Add a task" autocomplete="off"></label>
        <label class="field narrow time-in"><span class="sr">Time (optional)</span><input name="time" type="time" aria-label="Time (optional)"></label>
        <button class="btn primary" type="submit">${icon('plus', 16)} Add</button>
      </form>
      ${list.length ? `
        <p class="soft list-count">${done} of ${list.length} done</p>
        <div class="meter-bar"><i style="width:${Math.round(done / list.length * 100)}%"></i></div>
        <ul class="todo-list">${list.map(t => todoRow(t)).join('')}</ul>
        ${done ? `<button class="text-btn" data-clear-done>Clear ${plural(done, 'finished task')}</button>` : ''}`
        : `<p class="empty">Nothing on the list${u.date === today ? ' today' : ''} yet.</p>`}
    </section>`;
}

function itemRow(it) {
  const sub = it.list === 'grocery'
    ? [it.qty, it.note].filter(Boolean).join(' \u00B7 ')
    : [it.priority === 'want' ? 'Want' : 'Need', it.where, it.note].filter(Boolean).join(' \u00B7 ');
  return `
    <li class="todo${it.done ? ' done' : ''}">
      <button class="ev-check" role="checkbox" aria-checked="${it.done}" aria-label="${esc(it.text)}: ${it.done ? 'checked off' : 'not yet'}" data-item-done="${esc(it.id)}" style="--ev:var(--accent)">${it.done ? icon('check', 15) : ''}</button>
      <button class="todo-text" data-item="${esc(it.id)}"><span>${esc(it.text)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}</button>
      ${it.list === 'buy' && it.price != null ? `<span class="item-price">${esc(money(it.price))}</span>` : ''}
    </li>`;
}

function groceryTab() {
  const items = itemsIn('grocery');
  const left = items.filter(i => !i.done).length;
  const groups = GROCERY_CATS.map(c => [c, items.filter(i => i.category === c)]).filter(([, l]) => l.length);
  return `
    <section class="list-card">
      <form class="quick-add" data-add="grocery">
        <label class="field"><span class="sr">Item</span><input name="text" type="text" maxlength="80" placeholder="Add an item, like eggs or apples" autocomplete="off"></label>
        <label class="field narrow"><span class="sr">How many</span><input name="qty" type="text" maxlength="20" placeholder="How many"></label>
        <button class="btn primary" type="submit">${icon('plus', 16)} Add</button>
      </form>
      ${items.length ? `<p class="soft list-count">${left ? `${plural(left, 'item')} to get` : 'Everything is in the cart.'}</p>
        ${groups.map(([c, l]) => `<h3 class="list-group">${esc(c)}</h3><ul class="todo-list">${l.map(itemRow).join('')}</ul>`).join('')}
        ${items.length - left ? `<button class="text-btn" data-clear="grocery">Clear ${plural(items.length - left, 'checked item')}</button>` : ''}`
        : '<p class="empty">Your grocery list is empty. Items are sorted by aisle as you add them.</p>'}
    </section>`;
}

function buyTab() {
  const items = itemsIn('buy');
  const open = items.filter(i => !i.done);
  const total = open.reduce((a, i) => a + (i.price || 0), 0);
  const need = open.filter(i => i.priority !== 'want'), want = open.filter(i => i.priority === 'want');
  const bought = items.filter(i => i.done);
  return `
    <section class="list-card">
      <form class="quick-add" data-add="buy">
        <label class="field"><span class="sr">Thing to buy</span><input name="text" type="text" maxlength="80" placeholder="Something you need to buy" autocomplete="off"></label>
        <label class="field narrow"><span class="sr">Price (optional)</span><input name="price" type="text" inputmode="decimal" placeholder="Price"></label>
        <button class="btn primary" type="submit">${icon('plus', 16)} Add</button>
      </form>
      ${items.length ? `
        <p class="soft list-count">${plural(open.length, 'thing')} to buy${total ? ` \u00B7 about ${esc(money(total))}` : ''}</p>
        ${need.length ? `<h3 class="list-group">Need</h3><ul class="todo-list">${need.map(itemRow).join('')}</ul>` : ''}
        ${want.length ? `<h3 class="list-group">Want</h3><ul class="todo-list">${want.map(itemRow).join('')}</ul>` : ''}
        ${bought.length ? `<h3 class="list-group">Bought</h3><ul class="todo-list">${bought.map(itemRow).join('')}</ul><button class="text-btn" data-clear="buy">Clear ${plural(bought.length, 'bought item')}</button>` : ''}`
        : '<p class="empty">Keep track of things you need to buy, with prices if you like.</p>'}
    </section>`;
}

export function render() {
  const u = ui();
  const body = { todo: todoTab, grocery: groceryTab, buy: buyTab }[u.tab]();
  return `
    <section class="lists">
      <header class="page-head">
        <p class="eyebrow">Chapter ${roman(sectionIndex('lists') + 1)}</p>
        <h1 class="display">My Lists</h1>
        <p class="motto">A clear list, a calm mind.</p>
      </header>
      <div class="segmented fit-tabs three" role="tablist" aria-label="Lists">
        ${Object.entries(TABS).map(([k, v]) => `<button role="tab" aria-selected="${u.tab === k}" aria-checked="${u.tab === k}" data-ltab="${k}">${v}</button>`).join('')}
      </div>
      ${body}
    </section>`;
}

/** Toggles a to-do from any screen. Returns true when the click was a to-do check. */
export async function handleTodoClick(b) {
  if (b.dataset.todoDone) {
    const t = lists.todos.find(x => x.id === b.dataset.todoDone);
    if (t) await saveTodo({ ...t, done: !t.done });
    return true;
  }
  if (b.dataset.todo) { openTodoEditor(lists.todos.find(x => x.id === b.dataset.todo)); return 'opened'; }
  return false;
}

export function bind(root) {
  const u = ui();
  root.addEventListener('submit', async e => {
    const f = e.target.closest('form[data-add]');
    if (!f) return;
    e.preventDefault();
    const text = f.text.value.trim();
    if (!text) { f.text.focus(); return; }
    const kind = f.dataset.add;
    if (kind === 'todo') await saveTodo({ ...newTodo(u.date), text, time: f.time.value || '' });
    else if (kind === 'grocery') await saveItem({ ...newItem('grocery'), text, qty: f.qty.value.trim(), category: guessCategory(text) });
    else await saveItem({ ...newItem('buy'), text, price: toCents(f.price.value) });
    rerender({ keepScroll: true });
    const again = document.querySelector(`form[data-add="${kind}"] input[name="text"]`);
    again?.focus({ preventScroll: true });
  });
  root.addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (!b || b.getAttribute('type') === 'submit') return;
    const d = b.dataset;
    if (d.ltab) { u.tab = d.ltab; rerender({ keepScroll: false }); return; }
    if (d.day !== undefined) { u.date = d.day === '0' ? localISODate() : addDays(u.date, Number(d.day)); rerender({ keepScroll: true }); return; }
    const t = await handleTodoClick(b);
    if (t === true) { rerender({ keepScroll: true }); return; }
    if (t) return;
    if (d.itemDone) { const it = lists.items.find(x => x.id === d.itemDone); if (it) { await saveItem({ ...it, done: !it.done }); rerender({ keepScroll: true }); } }
    else if (d.item) openItemEditor(lists.items.find(x => x.id === d.item));
    else if (d.carry !== undefined) {
      const late = unfinishedBefore(localISODate());
      for (const x of late) await saveTodo({ ...x, date: localISODate() });
      rerender({ keepScroll: true }); toast(`${plural(late.length, 'task')} moved to today`);
    } else if (d.clearDone !== undefined) {
      const done = todosOn(u.date).filter(x => x.done);
      const ok = await confirmDialog({ title: `Clear ${plural(done.length, 'finished task')}?`, message: 'Finished tasks for this day will be removed.', confirm: 'Clear' });
      if (ok) { for (const x of done) await deleteTodo(x.id); rerender({ keepScroll: true }); }
    } else if (d.clear) {
      const n = itemsIn(d.clear).filter(i => i.done).length;
      const ok = await confirmDialog({ title: `Clear ${plural(n, 'checked item')}?`, message: 'Checked items will be removed from the list.', confirm: 'Clear' });
      if (ok) { await clearChecked(d.clear); rerender({ keepScroll: true }); }
    }
  });
}

export function openTodoEditor(existing = null, { date } = {}) {
  if (existing === undefined) return;
  const d = existing ? { ...existing } : newTodo(date);
  openSheet({
    title: existing ? 'Task' : 'New Task',
    build(sheet, close) {
      const body = $('.sheet-body', sheet);
      $('.sheet-head-end', sheet).innerHTML = `<button class="text-btn strong" data-act="save">Save</button>`;
      body.innerHTML = `
        <label class="field"><span>Task</span><input id="td-text" type="text" maxlength="140" value="${esc(d.text)}"></label>
        <div class="field-row">
          <label class="field"><span>Day</span><input id="td-date" type="date" value="${esc(d.date)}"></label>
          <label class="field"><span>Time (optional)</span><input id="td-time" type="time" value="${esc(d.time || '')}"></label>
        </div>
        <label class="field"><span>Note</span><textarea id="td-note" rows="2">${esc(d.note || '')}</textarea></label>
        <label class="switch-row"><span>Done</span><input id="td-done" type="checkbox" class="switch"${d.done ? ' checked' : ''}></label>
        ${existing ? `<div class="event-actions form-group"><button class="btn danger-outline" data-act="delete">${icon('trash', 18)} Delete Task</button></div>` : ''}`;
      sheet.addEventListener('click', async e => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.act === 'save') {
          d.text = $('#td-text', body).value; d.date = $('#td-date', body).value || d.date; d.time = $('#td-time', body).value;
          d.note = $('#td-note', body).value.trim(); d.done = $('#td-done', body).checked;
          if (!d.text.trim()) { toast('Please write the task'); return; }
          await saveTodo(d); close(); rerender({ keepScroll: true });
        } else if (b.dataset.act === 'delete') {
          const ok = await confirmDialog({ title: 'Delete this task?', message: `\u201C${d.text}\u201D will be removed.` });
          if (ok) { await deleteTodo(d.id); close(); rerender({ keepScroll: true }); }
        }
      });
    }
  });
}

function openItemEditor(it) {
  if (!it) return;
  const d = { ...it };
  const grocery = d.list === 'grocery';
  openSheet({
    title: grocery ? 'Grocery Item' : 'Thing to Buy',
    build(sheet, close) {
      const body = $('.sheet-body', sheet);
      $('.sheet-head-end', sheet).innerHTML = `<button class="text-btn strong" data-act="save">Save</button>`;
      body.innerHTML = `
        <label class="field"><span>Item</span><input id="it-text" type="text" maxlength="80" value="${esc(d.text)}"></label>
        ${grocery ? `
        <div class="field-row">
          <label class="field"><span>How many</span><input id="it-qty" type="text" maxlength="20" value="${esc(d.qty || '')}"></label>
          <label class="field"><span>Aisle</span><select id="it-cat">${GROCERY_CATS.map(c => `<option${d.category === c ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
        </div>` : `
        <div class="field-row">
          <label class="field"><span>Price (optional)</span><input id="it-price" type="text" inputmode="decimal" value="${esc(centsToInput(d.price))}"></label>
          <label class="field"><span>Where to buy</span><input id="it-where" type="text" maxlength="60" value="${esc(d.where || '')}"></label>
        </div>
        <div class="segmented" role="radiogroup" aria-label="Priority">
          ${[['need', 'Need'], ['want', 'Want']].map(([k, v]) => `<button role="radio" aria-checked="${d.priority === k}" data-pri="${k}">${v}</button>`).join('')}
        </div>`}
        <label class="field"><span>Note</span><input id="it-note" type="text" maxlength="120" value="${esc(d.note || '')}"></label>
        <div class="event-actions form-group"><button class="btn danger-outline" data-act="delete">${icon('trash', 18)} Delete</button></div>`;
      sheet.addEventListener('click', async e => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.pri) { d.priority = b.dataset.pri; body.querySelectorAll('[data-pri]').forEach(x => x.setAttribute('aria-checked', String(x === b))); }
        else if (b.dataset.act === 'save') {
          d.text = $('#it-text', body).value; d.note = $('#it-note', body).value.trim();
          if (grocery) { d.qty = $('#it-qty', body).value.trim(); d.category = $('#it-cat', body).value; }
          else { d.price = toCents($('#it-price', body).value); d.where = $('#it-where', body).value.trim(); }
          if (!d.text.trim()) { toast('Please name the item'); return; }
          await saveItem(d); close(); rerender({ keepScroll: true });
        } else if (b.dataset.act === 'delete') {
          const ok = await confirmDialog({ title: 'Delete this item?', message: `\u201C${d.text}\u201D will be removed from the list.` });
          if (ok) { await deleteItem(d.id); close(); rerender({ keepScroll: true }); }
        }
      });
    }
  });
}
