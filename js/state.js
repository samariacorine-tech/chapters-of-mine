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

export async function loadPrefs() {
  state.prefs = normalizePrefs(await store.get('prefs', null));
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
