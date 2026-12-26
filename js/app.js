// Chapters of Mine: start-up, theme application and drawing the binder.
import { state, onRender, onTheme, loadPrefs, reloadPrefs, go, setPrefs } from './state.js';
import { loadCloud, onRemoteChanges, onStatus, cloud } from './sync.js';
import { openAccountSheet } from './ui/account.js';
const cloudOn = () => cloud.available;
import { openSheet, toast } from './ui/dialogs.js';
import { resolve, HEADING_FONTS, BODY_FONTS, TEXT_SIZES, coverInk } from './themes.js';
import { coverBackground, deskBackground, paperGrain } from './textures.js';
import { featured } from './featured.js';
import { requestPersistence, get as storeGet, set as storeSet } from './store.js';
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
import { loadToday, today } from './ui/today.js';
import { loadBoards } from './board.js';
import { esc } from './util.js';
import { icon } from './sections.js';
import { security, loadSecurity } from './lock.js';
import { showLockScreen } from './ui/lock.js';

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
  if (locked) return; // nothing personal is drawn while the lock screen is up
  const app = document.getElementById('app');
  const scroller = app.querySelector('.page-scroll');
  const scrollTop = opts.keepScroll && scroller ? scroller.scrollTop : 0;
  drawApp(app, opts);
  bindShell(app);
  const next = app.querySelector('.page-scroll');
  if (next && opts.keepScroll) next.scrollTop = scrollTop;
}

// ---------- First open ----------

/** A brand-new notebook asks whose story it is. */
function askName() {
  state.ui.askName = false;
  openSheet({
    title: 'Welcome to Chapters of Mine',
    build(sheet, close) {
      sheet.querySelector('.sheet-body').insertAdjacentHTML('beforeend', `
        <form class="welcome-name" data-welcome>
          <p>This is your private binder. ${cloudOn() ? 'Everything you write stays on this device unless you sign in, and then it is locked so only you can read it.' : 'Everything you write stays on this device.'}</p>
          <label class="field"><span>What should we call you?</span>
            <input id="welcome-name" type="text" autocapitalize="words" autocomplete="given-name" maxlength="40" placeholder="Your name"></label>
          <div class="event-actions">
            <button type="button" class="btn ghost" data-skip>Skip for Now</button>
            <button type="submit" class="btn primary">Begin My Story</button>
          </div>
          <p class="field-note">You can change your name any time in Settings.</p>
          ${cloudOn() ? '<button type="button" class="btn ghost welcome-signin" data-welcome-signin>I already have an account. Sign In</button>' : ''}
        </form>`);
      const input = sheet.querySelector('#welcome-name');
      sheet.querySelector('[data-welcome-signin]')?.addEventListener('click', () => { close(); openAccountSheet(); });
      sheet.querySelector('[data-skip]').addEventListener('click', async () => { await setPrefs({ name: '' }); close(); });
      sheet.querySelector('[data-welcome]').addEventListener('submit', async e => {
        e.preventDefault();
        await setPrefs({ name: input.value.trim() });
        close();
        if (input.value.trim()) toast(`Welcome, ${input.value.trim()}`);
      });
      setTimeout(() => input.focus(), 50);
    }
  });
}

// ---------- App lock ----------

let locked = false;
let hiddenAt = 0;
let lastActive = Date.now();

/** Clears the page and shows the lock screen. Resolves once unlocked, then redraws. */
async function lock() {
  if (locked || !security.enabled) return;
  locked = true;
  state.menuOpen = false;
  document.getElementById('layer').replaceChildren();
  const app = document.getElementById('app');
  const scroller = app.querySelector('.page-scroll');
  const scrollTop = scroller ? scroller.scrollTop : 0;
  document.body.classList.remove('privacy');
  await showLockScreen(app);
  locked = false;
  lastActive = Date.now();
  draw();
  const next = app.querySelector('.page-scroll');
  if (next) next.scrollTop = scrollTop;
}

function watchLock() {
  window.addEventListener('chapters:lock', () => lock());
  const away = () => {
    if (!security.enabled || locked) return;
    hiddenAt = Date.now();
    if (security.autoLock === 0) lock();
    else document.body.classList.add('privacy');
  };
  const back = () => {
    document.body.classList.remove('privacy');
    if (!security.enabled || locked || !hiddenAt) return;
    const mins = security.autoLock;
    if (mins >= 0 && Date.now() - hiddenAt >= mins * 60000) lock();
    hiddenAt = 0;
  };
  document.addEventListener('visibilitychange', () => (document.hidden ? away() : back()));
  window.addEventListener('pagehide', away);
  window.addEventListener('pageshow', back);
  for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart']) {
    window.addEventListener(ev, () => { lastActive = Date.now(); }, { passive: true, capture: true });
  }
  // Locks after the chosen time with no taps, even while the app stays open.
  setInterval(() => {
    const mins = security.autoLock;
    if (security.enabled && !locked && mins > 0 && Date.now() - lastActive >= mins * 60000) lock();
  }, 10000);
}

const loadAll = () => Promise.all([featured.load(), loadCalendar(), loadJournal(), loadFiles(), loadWellness(), loadNutrition(), loadFitness(), loadPrayers(), loadLists(), loadBudget(), loadToday(), loadBoards()]);

/** Entries changed on another device: read everything again and redraw, without interrupting an open form. */
async function refreshFromCloud() {
  if (document.querySelector('#layer .sheet')) { setTimeout(refreshFromCloud, 3000); return; }
  await reloadPrefs();
  await loadAll();
  applyTheme();
  draw({ keepScroll: true });
}

async function start() {
  onTheme(applyTheme);
  onRender(draw);
  await loadSecurity();
  await loadPrefs(); // first, so a brand-new notebook is recognized before anything is saved
  locked = security.enabled; // decided before anything is drawn
  await loadAll();
  await loadCloud();
  onRemoteChanges(refreshFromCloud);
  onStatus(() => { if (state.section === 'settings' && !document.querySelector('#layer .sheet')) draw({ keepScroll: true }); });
  state.ui.installTipHidden = await storeGet('installTipHidden', false);
  state.ui.lastBackup = await storeGet('lastBackup', null);
  state.ui.backupSnooze = await storeGet('backupSnooze', null);
  state.ui.notebookStarted = await storeGet('notebookStarted', null);
  if (!state.ui.notebookStarted) {
    // A notebook from before backup reminders: remind now if it has never been backed up.
    state.ui.notebookStarted = new Date(0).toISOString();
    await storeSet('notebookStarted', state.ui.notebookStarted);
  }
  applyTheme();
  darkQuery.addEventListener('change', () => { if (state.prefs.appearance === 'system') { applyTheme(); draw({ keepScroll: true }); } });

  if (locked) {
    await showLockScreen(document.getElementById('app'));
    locked = false;
    lastActive = Date.now();
  }
  watchLock();

  const initial = location.hash.slice(1);
  go(initial || (today.startHere ? 'today' : 'home'));
  window.addEventListener('hashchange', () => {
    const id = location.hash.slice(1);
    if (id && id !== state.section) go(id);
  });

  if (state.ui.askName) askName();
  startAlerts(showAlert);
  requestPersistence();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(err => console.warn('Offline copy unavailable:', err));
  }
}

/** An alert card at the top of the screen, for an event alert while the app is open. */
function showAlert(occ) {
  if (locked) return;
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
