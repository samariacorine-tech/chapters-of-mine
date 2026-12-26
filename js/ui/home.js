// Home: greeting, date, the featured study and the day at a glance.
import { esc } from '../util.js';
import { icon, sectionById, sectionIndex } from '../sections.js';
import { state } from '../state.js';
import { featured } from '../featured.js';
import * as store from '../store.js';
import { studyCard, openStudyEditor } from './featured-ui.js';
import { divider } from './chapter.js';

const OVERVIEW = [
  { title: 'Upcoming Appointments', icon: 'clock', detail: "Today's appointments will gather here, in time order.", section: 'calendar' },
  { title: 'Important Reminders', icon: 'bell', detail: 'Reminders and deadlines due today and tomorrow.', section: 'calendar' },
  { title: "Today's Journal", icon: 'pencil', detail: "Start today's page: a diary entry, gratitude or a quiet reflection.", section: 'journal' },
  { title: 'Wellness Today', icon: 'leaf', detail: 'Mood, energy and cycle notes for today, kept private.', section: 'wellness' },
  { title: 'Workout Schedule', icon: 'dumbbell', detail: "Today's planned routine and your recent progress.", section: 'fitness' },
  { title: 'Nutrition', icon: 'cup', detail: 'Log breakfast, lunch, dinner, snacks and water.', section: 'nutrition' },
  { title: 'Upcoming Special Dates', icon: 'gift', detail: 'Birthdays and anniversaries in the next 30 days.', section: 'calendar' }
];

function greeting(now) {
  const h = now.getHours();
  const part = h >= 5 && h < 12 ? 'Good morning' : h >= 12 && h < 17 ? 'Good afternoon' : 'Good evening';
  const name = (state.prefs.name || '').trim();
  return name ? `${part}, ${name}.` : `${part}.`;
}

function dayOfYear(d) {
  return Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(d.getFullYear(), 0, 1)) / 86400000) + 1;
}

const isStandalone = () => window.navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const isAppleTouch = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

function installTip() {
  if (isStandalone() || !isAppleTouch() || state.ui.installTipHidden) return '';
  return `
    <aside class="install-tip glass">
      <span class="install-icon">${icon('share', 20)}</span>
      <p><strong>Keep Chapters of Mine on your Home Screen.</strong> Tap the Share button in Safari, then <em>Add to Home Screen</em>. It will then open like an app and work without internet.</p>
      <button class="text-btn" data-action="hide-install">Not now</button>
    </aside>`;
}

export function render() {
  const now = new Date();
  const dateLine = now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  return `
    <section class="home">
      ${installTip()}
      <header class="home-header">
        <div>
          <p class="eyebrow">${esc(dateLine)}</p>
          <h1 class="display welcome">Welcome back to your story.</h1>
          <p class="greeting">${esc(greeting(now))}</p>
          <p class="soft">Day ${dayOfYear(now)} of your ${now.getFullYear()} chapter.</p>
        </div>
        <div class="date-seal" aria-hidden="true">
          <span>${esc(now.toLocaleDateString(undefined, { month: 'short' }))}</span>
          <strong>${now.getDate()}</strong>
          <span>${esc(now.toLocaleDateString(undefined, { weekday: 'short' }))}</span>
        </div>
      </header>

      ${studyCard(featured.current)}

      ${divider()}

      <div class="section-head">
        <p class="eyebrow">Today at a glance</p>
        <h2>Your Daily Overview</h2>
      </div>

      <div class="overview">
        ${OVERVIEW.map(item => {
          const s = sectionById(item.section);
          return `
          <button class="ov-card" data-go="${s.id}" style="--tab:var(--tab-${sectionIndex(s.id) % 9})">
            <span class="ov-top">
              <span class="ov-icon">${icon(item.icon, 19)}</span>
              <span class="ov-badge" aria-label="Arrives in phase ${s.phase}">Phase ${s.phase}</span>
            </span>
            <strong>${esc(item.title)}</strong>
            <span class="ov-detail">${esc(item.detail)}</span>
            <span class="ov-link">Open ${esc(s.title)} ${icon('arrow', 16)}</span>
          </button>`;
        }).join('')}
      </div>

      <p class="tagline">My Life. My Growth. My Chapters.</p>
    </section>`;
}

let clock = null;

export function bind(root) {
  root.querySelector('[data-action="edit-study"]')?.addEventListener('click', openStudyEditor);
  root.querySelector('[data-action="hide-install"]')?.addEventListener('click', e => {
    state.ui.installTipHidden = true;
    store.set('installTipHidden', true);
    e.target.closest('.install-tip')?.remove();
  });
  // Keep the greeting and date current if the app stays open.
  clearInterval(clock);
  clock = setInterval(() => {
    if (state.section !== 'home') { clearInterval(clock); return; }
    const g = root.querySelector('.greeting');
    if (g) g.textContent = greeting(new Date());
  }, 60000);
}
