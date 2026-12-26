// The binder: desk, cover with divider tabs, the open page and the floating glass menu.
import { state, go, setPrefs, render } from '../state.js';
import { SECTIONS, sectionById, sectionIndex, icon } from '../sections.js';
import { esc, $, $$ } from '../util.js';
import { security } from '../lock.js';
import * as home from './home.js';
import * as settings from './settings.js';
import * as chapter from './chapter.js';
import * as calendar from './calendar.js';
import * as journalScreen from './journal.js';
import * as files from './files.js';
import * as wellnessScreen from './wellness.js';
import * as nutritionScreen from './nutrition.js';
import * as fitnessScreen from './fitness.js';
import * as bibleScreen from './bible.js';
import * as listsScreen from './lists.js';
import * as budgetScreen from './budget.js';
import * as todayScreen from './today.js';
import * as boardScreen from './board.js';

const screens = { home, settings, calendar, journal: journalScreen, files, wellness: wellnessScreen, nutrition: nutritionScreen, fitness: fitnessScreen, bible: bibleScreen, lists: listsScreen, budget: budgetScreen, today: todayScreen, board: boardScreen };
const screenFor = id => screens[id] || chapter;

const SIDEBAR_MODES = { expanded: 'Labeled Tabs', compact: 'Icons Only', hidden: 'Hidden' };

function tab(section) {
  const active = state.section === section.id;
  return `
    <button class="tab${active ? ' active' : ''}" data-go="${section.id}" style="--tab:var(--tab-${sectionIndex(section.id) % 9})"
      aria-label="${esc(section.title)}" ${active ? 'aria-current="page"' : ''}>
      <span class="tab-edge"></span>
      ${icon(section.icon, 21)}
      <span class="tab-label">${esc(section.title)}</span>
    </button>`;
}

function sidebar() {
  const mode = state.prefs.sidebar;
  return `
    <nav class="sidebar" data-mode="${mode}" aria-label="Binder sections">
      <button class="brand" data-go="home">
        <span class="seal">C</span>
        <span class="brand-text"><span>Chapters</span> <em>of Mine</em></span><span class="sr">, go to Home</span>
      </button>
      <div class="tabs">${SECTIONS.filter(s => s.id !== 'settings').map(tab).join('')}</div>
      <div class="tabs tabs-bottom">
        ${security.enabled ? `<button class="tab lock-tab" data-action="lock" aria-label="Lock Chapters of Mine" style="--tab:#CFAE72"><span class="tab-edge"></span>${icon('lock', 21)}<span class="tab-label">Lock</span></button>` : ''}
        ${tab(sectionById('settings'))}
      </div>
      <button class="collapse" data-action="toggle-sidebar" aria-label="${mode === 'compact' ? 'Expand binder tabs' : 'Collapse binder tabs'}">
        ${icon(mode === 'compact' ? 'chevronRight' : 'chevronLeft', 18)}
      </button>
    </nav>`;
}

function footer(section) {
  if (!state.prefs.pageNumbers) return '';
  return `
    <footer class="page-footer" aria-label="Page ${sectionIndex(section.id) + 1}, ${esc(section.title)}">
      <em>Chapters of Mine</em>
      <span>&mdash;&nbsp; ${sectionIndex(section.id) + 1} &nbsp;&mdash;</span>
      <em>${esc(section.title)}</em>
    </footer>`;
}

function pageContent(animate) {
  const section = sectionById(state.section);
  return `
    <div class="page-scroll${animate ? ' page-enter' : ''}">
      ${screenFor(section.id).render(section)}
    </div>
    ${footer(section)}`;
}

function floating() {
  const open = state.menuOpen;
  const side = state.prefs.floatingSide;
  return `
    <div class="floating ${side}${open ? ' open' : ''}">
      ${open ? '<div class="floating-backdrop" data-action="close-menu" aria-hidden="true"></div>' : ''}
      ${open ? `
      <div class="floating-menu glass" role="dialog" aria-label="Navigation">
        <p class="eyebrow">Chapters</p>
        <h2>${esc(sectionById(state.section).title)}</h2>
        <div class="menu-grid">
          ${SECTIONS.filter(s => s.id !== 'settings').map(s => `
            <button class="menu-item${s.id === state.section ? ' active' : ''}" data-go="${s.id}" style="--tab:var(--tab-${sectionIndex(s.id) % 9})">
              <span class="menu-icon">${icon(s.icon, 20)}</span>
              <span>${esc(s.title)}</span>
            </button>`).join('')}
        </div>
        <div class="menu-quick">
          <button data-go="home">${icon('home', 18)} Home</button>
          <button data-go="settings">${icon('gear', 18)} Settings</button>
          ${security.enabled ? `<button data-action="lock" class="menu-lock">${icon('lock', 18)} Lock</button>` : ''}
        </div>
        <div class="menu-binder wide-only">
          <p class="eyebrow soft">Binder tabs</p>
          <div class="segmented" role="radiogroup" aria-label="Binder tabs">
            ${Object.entries(SIDEBAR_MODES).map(([k, v]) => `
              <button role="radio" aria-checked="${state.prefs.sidebar === k}" data-action="sidebar" data-value="${k}">${v}</button>`).join('')}
          </div>
        </div>
      </div>` : ''}
      <button class="fab glass" data-action="toggle-menu" aria-label="${open ? 'Close navigation' : 'Open navigation'}" aria-expanded="${open}">
        ${icon(open ? 'close' : 'book', 26)}
      </button>
    </div>`;
}

export function renderShell(opts = {}) {
  const rings = state.prefs.rings ? `<div class="rings" aria-hidden="true">${'<i></i>'.repeat(7)}</div>` : '';
  return `
    <div class="binder" data-sidebar="${state.prefs.sidebar}" data-rings="${state.prefs.rings}">
      ${sidebar()}
      <main class="page-wrap">
        <div class="page">
          <div class="page-content" data-section="${state.section}">${pageContent(opts.animatePage)}</div>
          ${rings}
        </div>
      </main>
      <div class="floating-slot">${floating()}</div>
    </div>`;
}

/** Redraws only what changed when possible, so tab transitions stay smooth. */
export function drawApp(app, opts = {}) {
  const binder = $('.binder', app);
  if (!binder || opts.full) {
    app.innerHTML = renderShell(opts);
  } else {
    binder.dataset.sidebar = state.prefs.sidebar;
    binder.dataset.rings = state.prefs.rings;
    const side = $('.sidebar', binder);
    if (opts.animatePage) {
      // Only the open section changed: move the active tab so its transition plays.
      $$('.tab', side).forEach(t => {
        const active = t.dataset.go === state.section;
        t.classList.toggle('active', active);
        if (active) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
      });
    } else {
      side.outerHTML = sidebar();
    }
    const content = $('.page-content', binder);
    content.dataset.section = state.section;
    content.innerHTML = pageContent(opts.animatePage);
    const ringsEl = $('.rings', binder);
    if (state.prefs.rings && !ringsEl) $('.page', binder).insertAdjacentHTML('beforeend', `<div class="rings" aria-hidden="true">${'<i></i>'.repeat(7)}</div>`);
    if (!state.prefs.rings && ringsEl) ringsEl.remove();
    $('.floating-slot', binder).innerHTML = floating();
  }
  const section = sectionById(state.section);
  screenFor(section.id).bind?.($('.page-scroll', app), section);
}

let bound = false;

/** One set of listeners for the whole binder. */
export function bindShell(app) {
  if (bound) return;
  bound = true;
  app.addEventListener('click', event => {
    const goEl = event.target.closest('[data-go]');
    if (goEl && app.contains(goEl)) {
      go(goEl.dataset.go);
      return;
    }
    const act = event.target.closest('[data-action]');
    if (!act) return;
    switch (act.dataset.action) {
      case 'toggle-menu':
        state.menuOpen = !state.menuOpen;
        $('.floating-slot', app).innerHTML = floating();
        break;
      case 'close-menu':
        state.menuOpen = false;
        $('.floating-slot', app).innerHTML = floating();
        break;
      case 'toggle-sidebar':
        setPrefs({ sidebar: state.prefs.sidebar === 'expanded' ? 'compact' : 'expanded' });
        break;
      case 'sidebar':
        setPrefs({ sidebar: act.dataset.value });
        break;
      case 'lock':
        window.dispatchEvent(new Event('chapters:lock'));
        break;
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && state.menuOpen) {
      state.menuOpen = false;
      $('.floating-slot', app).innerHTML = floating();
    }
  });
}

export const rerenderPage = () => render({ keepScroll: true });
export { $$ };
