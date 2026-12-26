// Nutrition: meals (with optional calories and macros), water, goals and summaries.
import * as store from './store.js';
import { uid, localISODate, parseLocalDate } from './util.js';

export const MEALS = {
  breakfast: { name: 'Breakfast', icon: 'cup' },
  lunch: { name: 'Lunch', icon: 'cup' },
  dinner: { name: 'Dinner', icon: 'cup' },
  snack: { name: 'Snacks', icon: 'cup' }
};
export const MACROS = { calories: { name: 'Calories', unit: '' }, protein: { name: 'Protein', unit: 'g' }, carbs: { name: 'Carbs', unit: 'g' }, fat: { name: 'Fat', unit: 'g' } };

export const nutrition = {
  meals: [], water: [], loaded: false,
  settings: { waterGoal: 8, glassSize: '8 oz', calorieGoal: null, proteinGoal: null, carbsGoal: null, fatGoal: null, showMacros: true }
};

export async function loadNutrition() {
  const [meals, water, settings] = await Promise.all([store.records('meal'), store.records('water'), store.get('nutritionSettings', null)]);
  nutrition.meals = meals;
  nutrition.water = water;
  nutrition.settings = { ...nutrition.settings, ...(settings || {}) };
  nutrition.loaded = true;
}

export async function saveNutritionSettings(patch) {
  nutrition.settings = { ...nutrition.settings, ...patch };
  await store.set('nutritionSettings', nutrition.settings);
}

const num = v => (v === '' || v == null || isNaN(Number(v))) ? null : Math.max(0, Number(v));

export function newMeal(mealType = 'breakfast', date = localISODate()) {
  return { id: uid(), type: 'meal', date, mealType, name: '', ingredients: '', portion: '', calories: null, protein: null, carbs: null, fat: null, notes: '', attachments: [] };
}

export async function saveMeal(m) {
  const now = new Date().toISOString();
  const record = { ...m, name: (m.name || '').trim(), calories: num(m.calories), protein: num(m.protein), carbs: num(m.carbs), fat: num(m.fat), created: m.created || now, updated: now };
  await store.putRecord(record);
  const i = nutrition.meals.findIndex(x => x.id === record.id);
  if (i >= 0) nutrition.meals[i] = record; else nutrition.meals.push(record);
  return record;
}

export async function deleteMeal(id) {
  const m = nutrition.meals.find(x => x.id === id);
  await store.deleteRecord(id);
  for (const a of m?.attachments || []) if (!a.fromFiles) await store.deleteBlob(a.id).catch(() => {});
  nutrition.meals = nutrition.meals.filter(x => x.id !== id);
}

export const mealsOn = iso => nutrition.meals.filter(m => m.date === iso)
  .sort((a, b) => Object.keys(MEALS).indexOf(a.mealType) - Object.keys(MEALS).indexOf(b.mealType) || (a.created || '').localeCompare(b.created || ''));

export const waterOn = iso => nutrition.water.find(w => w.date === iso)?.glasses || 0;

export async function setWater(iso, glasses) {
  const record = { id: `water-${iso}`, type: 'water', date: iso, glasses: Math.max(0, Math.min(40, glasses)), updated: new Date().toISOString() };
  if (!record.glasses) {
    await store.deleteRecord(record.id);
    nutrition.water = nutrition.water.filter(w => w.id !== record.id);
    return;
  }
  await store.putRecord(record);
  const i = nutrition.water.findIndex(w => w.id === record.id);
  if (i >= 0) nutrition.water[i] = record; else nutrition.water.push(record);
}

/** Totals for one day. A macro total is null when no meal that day has it filled in. */
export function totals(iso) {
  const meals = mealsOn(iso);
  const out = { meals: meals.length, water: waterOn(iso) };
  for (const k of Object.keys(MACROS)) {
    const vals = meals.map(m => m[k]).filter(v => v != null);
    out[k] = vals.length ? Math.round(vals.reduce((a, b) => a + b, 0)) : null;
  }
  return out;
}

/** Seven days ending on `endIso`, with averages over the days that have entries. */
export function week(endIso) {
  const end = parseLocalDate(endIso);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 6 + i);
    const iso = localISODate(d);
    return { iso, day: d, ...totals(iso) };
  });
  const average = key => {
    const vals = days.map(d => d[key]).filter(v => v != null && v > 0);
    return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
  };
  return { days, avgCalories: average('calories'), avgWater: average('water'), avgProtein: average('protein'), loggedDays: days.filter(d => d.meals).length };
}
