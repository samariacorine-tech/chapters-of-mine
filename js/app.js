// Chapters of Mine: start-up, theme application and drawing the binder.
import { state, onRender, onTheme, loadPrefs, go } from './state.js';
import { resolve, HEADING_FONTS, BODY_FONTS, TEXT_SIZES, coverInk } from './themes.js';
import { coverBackground, deskBackground, paperGrain } from './textures.js';
import { featured } from './featured.js';
import { requestPersistence, get as storeGet } from './store.js';
import { drawApp, bindShell } from './ui/shell.js';
import { loadCalendar, cal, startLabel } from './calendar.js';
import { startAlerts } from './alerts.js';
import { loadJournal } from './journal.js';
import { loadFiles } from './files.js';
import { loadWellness } from './wellness.js';
import { loadNutrition } from './nutrition.js';
import { loadFitness } from './fitness.js';
import { loadPrayers } from './prayer.js';
import { loadLists } from './lists.js';
import { loadBudget } from './budget.js';
import { esc } from './util.js';
import { icon } from './sections.js';

const darkQuery = matchMedia('(prefers-color-scheme: dark)');

function isDark() {
  const a = state.prefs.appearance;
  return a === 'dark' || (a === 'system' && darkQuery.matches);
}

/** Pushes the current theme into CSS variables. Instant, and never touches records. */
function applyTheme() {
  state.dark = isDark();
  const r = resolve(state.prefs, state.dark);
  const p = r.palette;
  const root = document.documentElement.style;
  const vars = {
    '--canvas': p.canvas, '--canvas-deep': p.canvasDeep, '--paper': p.paper, '--paper-shade': p.paperShade,
    '--ink': p.ink, '--ink-soft': p.inkSoft, '--accent': p.accent, '--accent-soft': p.accentSoft, '--rule': p.rule,
    '--cover-ink': coverInk(r.cover),
    '--font-head': HEADING_FONTS[r.heading].stack,
    '--font-body': BODY_FONTS[r.body].stack,
    '--text-scale': TEXT_SIZES[state.prefs.textSize].scale,
    '--desk-bg': deskBackground(r.background, p, state.prefs.patternStrength),
    '--cover-bg': coverBackground(r.cover, state.prefs.patternStrength),
    '--paper-grain': state.prefs.paperTexture ? paperGrain(p.ink) : 'none'
  };
  p.tabs.forEach((c, i) => { vars[`--tab-${i}`] = c; });
  for (const [k, v] of Object.entries(vars)) root.setProperty(k, String(v));
  document.documentElement.dataset.scheme = state.dark ? 'dark' : 'light';
  document.documentElement.dataset.coverLight = (r.cover === 'ivoryLinen' || r.cover === 'blushVelvet') ? 'yes' : 'no';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', p.canvasDeep);
}

function draw(opts = {}) {
  const app = document.getElementById('app');
  const scroller = app.querySelector('.page-scroll');
  const scrollTop = opts.keepScroll && scroller ? scroller.scrollTop : 0;
  drawApp(app, opts);
  bindShell(app);
  const next = app.querySelector('.page-scroll');
  if (next && opts.keepScroll) next.scrollTop = scrollTop;
}

async function start() {
  onTheme(applyTheme);
  onRender(draw);
  await Promise.all([loadPrefs(), featured.load(), loadCalendar(), loadJournal(), loadFiles(), loadWellness(), loadNutrition(), loadFitness(), loadPrayers(), loadLists(), loadBudget()]);
  state.ui.installTipHidden = await storeGet('installTipHidden', false);
  state.ui.lastBackup = await storeGet('lastBackup', null);
  applyTheme();
  darkQuery.addEventListener('change', () => { if (state.prefs.appearance === 'system') { applyTheme(); draw({ keepScroll: true }); } });

  const initial = location.hash.slice(1);
  go(initial || 'home');
  window.addEventListener('hashchange', () => {
    const id = location.hash.slice(1);
    if (id && id !== state.section) go(id);
  });

  startAlerts(showAlert);
  requestPersistence();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(err => console.warn('Offline copy unavailable:', err));
  }
}

/** An alert card at the top of the screen, for an event alert while the app is open. */
function showAlert(occ) {
  const layer = document.getElementById('layer');
  const card = document.createElement('div');
  card.className = 'alert-card glass';
  card.setAttribute('role', 'alert');
  card.innerHTML = `
    <span class="alert-icon">${icon('bell', 20)}</span>
    <span class="alert-text"><strong>${esc(occ.event.title || 'Event')}</strong>
      <small>${esc(startLabel(occ))} \u00B7 ${esc(occ.day.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' }))}</small></span>
    <button class="text-btn" data-alert="open">View</button>
    <button class="round-btn" data-alert="close" aria-label="Dismiss">${icon('close', 16)}</button>`;
  card.addEventListener('click', e => {
    const b = e.target.closest('[data-alert]');
    if (!b) return;
    if (b.dataset.alert === 'open') {
      state.ui.cal = { ...(state.ui.cal || { view: 'month', hidden: [] }), selected: occ.date };
      go('calendar');
    }
    card.remove();
  });
  layer.appendChild(card);
  setTimeout(() => card.remove(), 60000);
}

start().catch(err => {
  console.error(err);
  document.getElementById('app').innerHTML =
    '<div class="boot"><p>Something went wrong while opening your binder. Please close and reopen the app.</p></div>';
});
