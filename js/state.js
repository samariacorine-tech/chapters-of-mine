// App state and actions shared by every screen.
import * as store from './store.js';
import { normalizePrefs, DEFAULT_PREFS } from './themes.js';
import { SECTIONS } from './sections.js';

export const state = {
  prefs: normalizePrefs(null),
  section: 'home',
  menuOpen: false,
  dark: false,
  ui: {}           // remembered view details, such as scroll positions
};

let renderHook = () => {};
let themeHook = () => {};
export const onRender = fn => { renderHook = fn; };
export const onTheme = fn => { themeHook = fn; };
export const render = (opts) => renderHook(opts);

/** The notebook made before names were asked for belongs to Samaria, so it keeps her name. */
const FIRST_OWNER = 'Samaria';

export async function loadPrefs() {
  const saved = await store.get('prefs', null);
  if (saved && typeof saved.name === 'string') { state.prefs = normalizePrefs(saved); return; }
  if (saved || await store.hasAnyData()) {
    // An existing notebook whose name came only from the old default
    state.prefs = normalizePrefs({ ...(saved || {}), name: FIRST_OWNER });
    await store.set('prefs', state.prefs);
    return;
  }
  state.prefs = normalizePrefs(null);
  await store.set('notebookStarted', new Date().toISOString()); // the first backup reminder waits a week
  await store.set('prefs', state.prefs); // saved with no name, so this notebook is never mistaken for Samaria's
  state.ui.askName = true; // a brand-new notebook: ask who it belongs to
}

/** Re-reads settings after the notebook changed on another device. */
export async function reloadPrefs() {
  const saved = await store.get('prefs', null);
  state.prefs = normalizePrefs(saved && typeof saved.name === 'string' ? saved : { ...(saved || {}), name: state.prefs.name });
}

/** Changes appearance settings, saves them, and redraws the app. */
export async function setPrefs(patch, { rerender = true } = {}) {
  state.prefs = normalizePrefs({ ...state.prefs, ...patch });
  themeHook();
  if (rerender) render({ keepScroll: true });
  await store.set('prefs', state.prefs);
}

export async function applyThemeChoice(themeId) {
  await setPrefs({ themeId, headingFont: null, bodyFont: null, background: null, cover: null, accent: null, paper: null });
}

export async function restoreDefaults() {
  await setPrefs({ ...DEFAULT_PREFS, name: state.prefs.name, sidebar: state.prefs.sidebar });
}

export function go(sectionId) {
  if (!SECTIONS.some(s => s.id === sectionId)) sectionId = 'home';
  const changed = state.section !== sectionId;
  state.section = sectionId;
  state.menuOpen = false;
  if (location.hash.slice(1) !== sectionId) history.replaceState(null, '', '#' + sectionId);
  render({ animatePage: changed });
}
