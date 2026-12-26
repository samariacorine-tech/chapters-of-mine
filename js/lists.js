// My Lists: the day's to-do list, the grocery list and things to buy.
import * as store from './store.js';
import { uid, localISODate } from './util.js';

export const GROCERY_CATS = ['Produce', 'Meat and Seafood', 'Dairy and Eggs', 'Bakery', 'Pantry', 'Frozen', 'Drinks', 'Household', 'Personal Care', 'Other'];
const GUESS = [
  ['Produce', /apple|banana|berr|grape|lemon|lime|orange|lettuce|spinach|kale|tomato|onion|garlic|potato|carrot|pepper|avocado|cucumber|broccoli|fruit|vegetable|herb|cilantro|celery|mushroom|peach|pear|melon/],
  ['Meat and Seafood', /chicken|beef|pork|turkey|salmon|fish|shrimp|bacon|sausage|steak|ham|tuna|lamb/],
  ['Dairy and Eggs', /milk|cheese|yogurt|butter|egg|cream/],
  ['Bakery', /bread|bagel|bun|tortilla|muffin|croissant|cake|roll/],
  ['Frozen', /frozen|ice cream|pizza/],
  ['Drinks', /water|juice|coffee|tea|soda|sparkling|wine/],
  ['Household', /paper towel|toilet|detergent|soap|trash bag|foil|sponge|cleaner|bleach|napkin/],
  ['Personal Care', /shampoo|conditioner|toothpaste|deodorant|lotion|razor|floss|vitamin/],
  ['Pantry', /rice|pasta|bean|flour|sugar|oil|salt|spice|cereal|oat|sauce|soup|nut|honey|peanut|can|snack|chip|cracker/]
];
export const guessCategory = text => (GUESS.find(([, re]) => re.test((text || '').toLowerCase())) || ['Other'])[0];

export const lists = { todos: [], items: [], loaded: false };

export async function loadLists() {
  const [todos, items] = await Promise.all([store.records('todo'), store.records('listitem')]);
  lists.todos = todos;
  lists.items = items;
  lists.loaded = true;
}

const put = async (arr, record) => {
  await store.putRecord(record);
  const i = arr.findIndex(x => x.id === record.id);
  if (i >= 0) arr[i] = record; else arr.push(record);
  return record;
};

// ---------- to-dos ----------

export const newTodo = (date = localISODate()) => ({ id: uid(), type: 'todo', date, text: '', done: false, time: '', note: '' });
export const saveTodo = t => put(lists.todos, { ...t, text: (t.text || '').trim(), created: t.created || new Date().toISOString(), updated: new Date().toISOString() });
export async function deleteTodo(id) { await store.deleteRecord(id); lists.todos = lists.todos.filter(t => t.id !== id); }
export const todosOn = iso => lists.todos.filter(t => t.date === iso)
  .sort((a, b) => (a.done - b.done) || (a.time || '99').localeCompare(b.time || '99') || (a.created || '').localeCompare(b.created || ''));
export const unfinishedBefore = iso => lists.todos.filter(t => !t.done && t.date < iso);

// ---------- grocery and to-buy items ----------

export const newItem = list => ({ id: uid(), type: 'listitem', list, text: '', qty: '', category: list === 'grocery' ? 'Other' : '', price: null, where: '', priority: 'need', note: '', done: false });
export const saveItem = it => put(lists.items, { ...it, text: (it.text || '').trim(), created: it.created || new Date().toISOString(), updated: new Date().toISOString() });
export async function deleteItem(id) { await store.deleteRecord(id); lists.items = lists.items.filter(t => t.id !== id); }
export const itemsIn = list => lists.items.filter(i => i.list === list).sort((a, b) => (a.done - b.done) || (a.created || '').localeCompare(b.created || ''));
export async function clearChecked(list) {
  for (const it of lists.items.filter(i => i.list === list && i.done)) await store.deleteRecord(it.id);
  lists.items = lists.items.filter(i => !(i.list === list && i.done));
}
