// Budget: each paycheck and a plan for where every cent goes. Money is kept in whole cents.
import * as store from './store.js';
import { uid, localISODate } from './util.js';

export const CURRENCIES = { USD: 'US dollar ($)', CAD: 'Canadian dollar ($)', GBP: 'British pound (\u00A3)', EUR: 'Euro (\u20AC)', JMD: 'Jamaican dollar ($)', AUD: 'Australian dollar ($)' };
export const LINE_COLORS = ['#B8955A', '#7FA07A', '#6E9CC2', '#C77B8B', '#9A86C2', '#D08A4E', '#5E9C97', '#A6785A', '#8C8C8C'];

const line = (name, color, mode = 'amount', value = 0) => ({ id: uid(), name, color, mode, value });
export const DEFAULT_PLAN = () => [
  line('Tithe and Giving', LINE_COLORS[0], 'percent', 10),
  line('Savings', LINE_COLORS[1], 'percent', 10),
  line('Rent or Mortgage', LINE_COLORS[2]),
  line('Utilities', LINE_COLORS[3]),
  line('Groceries', LINE_COLORS[4]),
  line('Transportation', LINE_COLORS[5]),
  line('Phone and Internet', LINE_COLORS[6]),
  line('Personal and Fun', LINE_COLORS[7])
];

export const budget = { paychecks: [], settings: { currency: 'USD', plan: [] }, loaded: false };

export async function loadBudget() {
  const [paychecks, settings] = await Promise.all([store.records('paycheck'), store.get('budgetSettings', null)]);
  budget.paychecks = paychecks;
  budget.settings = { currency: 'USD', plan: DEFAULT_PLAN(), ...(settings || {}) };
  budget.loaded = true;
}

export async function saveBudgetSettings(patch) {
  budget.settings = { ...budget.settings, ...patch };
  await store.set('budgetSettings', budget.settings);
}

/** "$1,234.56" for a number of cents. */
export function money(cents, { sign = false } = {}) {
  const v = (cents || 0) / 100;
  let s;
  try { s = new Intl.NumberFormat(undefined, { style: 'currency', currency: budget.settings.currency || 'USD' }).format(Math.abs(v)); }
  catch { s = Math.abs(v).toFixed(2); }
  return (v < 0 ? '\u2212' : sign && v > 0 ? '+' : '') + s;
}

/** Reads what someone typed ("1,250.5", "$80") into cents, or null. */
export function toCents(text) {
  if (text == null) return null;
  const t = String(text).replace(/[^\d.\-]/g, '');
  if (!t || t === '.' || t === '-') return null;
  const n = Number(t);
  return isFinite(n) ? Math.round(n * 100) : null;
}
export const centsToInput = c => c == null ? '' : (c / 100).toFixed(2);

/** The plan applied to a paycheck amount. Percentages are rounded to the cent. */
export function applyPlan(amount, plan = budget.settings.plan) {
  return plan.map(p => ({
    id: uid(), planId: p.id, name: p.name, color: p.color, done: false,
    amount: p.mode === 'percent' ? Math.round((amount || 0) * (p.value || 0) / 100) : Math.round((p.value || 0) * 100)
  }));
}

export function newPaycheck(date = localISODate()) {
  return { id: uid(), type: 'paycheck', date, source: '', amount: 0, lines: [], notes: '' };
}

export const assigned = p => p.lines.reduce((a, l) => a + (l.amount || 0), 0);
export const leftToAssign = p => (p.amount || 0) - assigned(p);

export async function savePaycheck(p) {
  const record = { ...p, source: (p.source || '').trim(), created: p.created || new Date().toISOString(), updated: new Date().toISOString() };
  await store.putRecord(record);
  const i = budget.paychecks.findIndex(x => x.id === record.id);
  if (i >= 0) budget.paychecks[i] = record; else budget.paychecks.push(record);
  return record;
}

export async function deletePaycheck(id) {
  await store.deleteRecord(id);
  budget.paychecks = budget.paychecks.filter(p => p.id !== id);
}

export const paychecksIn = month => budget.paychecks.filter(p => p.date.slice(0, 7) === month).sort((a, b) => b.date.localeCompare(a.date));
export const paychecksOn = iso => budget.paychecks.filter(p => p.date === iso);

/** Totals for a month (YYYY-MM): income, assigned, left, and each category by name. */
export function monthSummary(month) {
  const list = paychecksIn(month);
  const cats = new Map();
  for (const p of list) for (const l of p.lines) {
    const key = l.name.trim() || 'Unnamed';
    const c = cats.get(key) || { name: key, color: l.color, amount: 0, done: 0 };
    c.amount += l.amount || 0; if (l.done) c.done += l.amount || 0;
    cats.set(key, c);
  }
  const income = list.reduce((a, p) => a + (p.amount || 0), 0);
  const asg = list.reduce((a, p) => a + assigned(p), 0);
  return { count: list.length, income, assigned: asg, left: income - asg, categories: [...cats.values()].sort((a, b) => b.amount - a.amount) };
}
