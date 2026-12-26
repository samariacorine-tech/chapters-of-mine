// Settings: themes, colors, type, textures, cover and navigation.
// Every change applies at once and never touches personal records.
import { esc, roman, prefersReducedMotion } from '../util.js';
import { sectionById, sectionIndex, icon } from '../sections.js';
import { state, setPrefs, applyThemeChoice, restoreDefaults } from '../state.js';
import { THEMES, HEADING_FONTS, BODY_FONTS, TEXT_SIZES, BACKGROUNDS, COVERS, resolve } from '../themes.js';
import { coverBackground } from '../textures.js';
import { confirmDialog, toast } from './dialogs.js';

const seg = (name, options, current, label) => `
  <div class="segmented" role="radiogroup" aria-label="${esc(label)}">
    ${Object.entries(options).map(([k, v]) => `
      <button role="radio" aria-checked="${current === k}" data-pref="${name}" data-value="${k}">${esc(typeof v === 'string' ? v : v.name)}</button>`).join('')}
  </div>`;

const toggle = (name, label) => `
  <label class="switch-row"><span>${esc(label)}</span>
    <input type="checkbox" class="switch" data-pref-bool="${name}"${state.prefs[name] ? ' checked' : ''}>
  </label>`;

const group = (title, content, note = '') => `
  <section class="set-group">
    <h2>${esc(title)}</h2>
    <div class="set-card">${content}</div>
    ${note ? `<p class="set-note">${esc(note)}</p>` : ''}
  </section>`;

function themeCard(id) {
  const t = THEMES[id];
  const p = state.dark ? t.dark : t.light;
  const selected = state.prefs.themeId === id;
  return `
    <button class="theme-card${selected ? ' selected' : ''}" data-theme-id="${id}" aria-pressed="${selected}" aria-label="${esc(t.name)} theme">
      <span class="theme-preview" style="background:${p.canvas}">
        <span class="theme-cover" style="background:${coverBackground(t.cover, 0.6)}"></span>
        <span class="theme-paper" style="background:${p.paper}">
          <i style="background:${p.ink};width:58%"></i>
          <i style="background:${p.inkSoft};width:80%;height:4px;opacity:.6"></i>
          <i style="background:${p.inkSoft};width:66%;height:4px;opacity:.6"></i>
          <span class="theme-dots">
            <b style="background:${p.accent}"></b>${p.tabs.slice(0, 4).map(c => `<b style="background:${c}"></b>`).join('')}
          </span>
        </span>
      </span>
      <span class="theme-name" style="font-family:${esc(HEADING_FONTS[t.heading].stack)}">${esc(t.name)}${selected ? icon('check', 18) : ''}</span>
      <span class="theme-summary" style="font-family:${esc(BODY_FONTS[t.body].stack)}">${esc(t.summary)}</span>
    </button>`;
}

/** Switch theme with a circular reveal from the tapped card, where the browser supports it. */
async function switchTheme(card, e) {
  const id = card.dataset.themeId;
  if (id === state.prefs.themeId) return;
  const rect = card.getBoundingClientRect();
  const x = e.clientX || rect.left + rect.width / 2;
  const y = e.clientY || rect.top + rect.height / 2;
  const name = THEMES[id].name;
  if (!document.startViewTransition || prefersReducedMotion()) {
    document.documentElement.classList.add('theme-fade');
    await applyThemeChoice(id);
    setTimeout(() => document.documentElement.classList.remove('theme-fade'), 700);
  } else {
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const vt = document.startViewTransition(() => applyThemeChoice(id));
    vt.ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 750, easing: 'cubic-bezier(.65,0,.35,1)', pseudoElement: '::view-transition-new(root)' });
    }).catch(() => {});
    await vt.finished.catch(() => {});
  }
  toast(`${name} theme`);
}

export function render() {
  const r = resolve(state.prefs, state.dark);
  const s = sectionById('settings');
  return `
    <section class="settings">
      <header class="page-head">
        <p class="eyebrow">Chapter ${roman(sectionIndex('settings') + 1)}</p>
        <h1 class="display">Settings</h1>
        <p class="motto">${esc(s.motto)}</p>
      </header>

      ${group('Your Name', `<label class="field"><span class="sr">Your name</span><input id="set-name" type="text" value="${esc(state.prefs.name)}" autocapitalize="words" placeholder="Your name" maxlength="40"></label>`, 'Used in the Home greeting.')}

      ${group('Theme', `<div class="theme-grid">${Object.keys(THEMES).map(themeCard).join('')}</div>`,
        "Each theme brings its own colors, fonts, background and cover. Choosing one replaces any fonts or colors you picked by hand. Your records are never changed.")}

      ${group('Light and Dark', seg('appearance', { system: 'Match Device', light: 'Light', dark: 'Dark' }, state.prefs.appearance, 'Appearance'))}

      ${group('Typography', `
        <label class="set-row"><span>Headings</span>
          <select data-pref-select="headingFont">
            ${Object.entries(HEADING_FONTS).map(([k, v]) => `<option value="${k}"${r.heading === k ? ' selected' : ''}>${esc(v.name)}</option>`).join('')}
          </select>
        </label>
        <label class="set-row"><span>Reading text</span>
          <select data-pref-select="bodyFont">
            ${Object.entries(BODY_FONTS).map(([k, v]) => `<option value="${k}"${r.body === k ? ' selected' : ''}>${esc(v.name)}</option>`).join('')}
          </select>
        </label>
        <label class="set-row"><span>Text size</span>
          <select data-pref-select="textSize">
            ${Object.entries(TEXT_SIZES).map(([k, v]) => `<option value="${k}"${state.prefs.textSize === k ? ' selected' : ''}>${esc(v.name)}</option>`).join('')}
          </select>
        </label>
        <div class="type-sample">
          <h3>A New Chapter Begins</h3>
          <p>This is how your journal pages and notes will read.</p>
        </div>`)}

      ${group('Colors', `
        <div class="set-row"><span>Accent</span>
          <span class="color-pick">
            ${state.prefs.accent ? '<button class="text-btn" data-reset="accent">Use theme accent</button>' : ''}
            <input type="color" data-pref-color="accent" value="${esc(r.palette.accent)}" aria-label="Accent color">
          </span>
        </div>
        <div class="set-row"><span>Paper</span>
          <span class="color-pick">
            ${state.prefs.paper ? '<button class="text-btn" data-reset="paper">Use theme paper</button>' : ''}
            <input type="color" data-pref-color="paper" value="${esc(state.prefs.paper || r.theme.light.paper)}" aria-label="Paper color">
          </span>
        </div>`, 'Paper color applies in light mode.')}

      ${group('Backgrounds and Textures', `
        <div class="set-row"><span>Desk background</span>${seg('background', BACKGROUNDS, r.background, 'Desk background')}</div>
        <label class="set-row"><span>Cheetah print strength</span>
          <input type="range" min="0.2" max="1" step="0.05" value="${state.prefs.patternStrength}" data-pref-range="patternStrength">
        </label>
        ${toggle('paperTexture', 'Paper texture')}
        ${toggle('ruledLines', 'Ruled lines on notebook pages')}`)}

      ${group('Binder Cover', `
        <div class="cover-row" role="radiogroup" aria-label="Binder cover">
          ${Object.entries(COVERS).map(([k, v]) => `
            <button class="cover-swatch${r.cover === k ? ' selected' : ''}" role="radio" aria-checked="${r.cover === k}" data-pref="cover" data-value="${k}">
              <span class="cover-img" style="background:${coverBackground(k, state.prefs.patternStrength)}"></span>
              <span>${esc(v.name)}</span>
            </button>`).join('')}
        </div>`)}

      ${group('Navigation', `
        <div class="set-row"><span>Binder tabs</span>${seg('sidebar', { expanded: 'Labeled Tabs', compact: 'Icons Only', hidden: 'Hidden' }, state.prefs.sidebar, 'Binder tabs')}</div>
        <div class="set-row"><span>Floating button</span>${seg('floatingSide', { left: 'Left', right: 'Right' }, state.prefs.floatingSide, 'Floating button side')}</div>`,
        'On narrow windows, such as Split View, the binder tabs tuck away and the floating button takes over.')}

      ${group('Decorative Accents', `${toggle('rings', 'Binder rings')}${toggle('pageNumbers', 'Page numbers')}${toggle('dividers', 'Chapter dividers')}`)}

      ${group('Privacy', `<p class="privacy">${icon('shield', 22)} <span>Everything you write stays on this device. Chapters of Mine has no account and sends nothing anywhere. Your phone and iPad each keep their own separate copy.</span></p>`,
        'Backup and restore arrive in Phase 2. The app lock arrives in Phase 7.')}

      <button class="btn danger-outline" data-action="restore-defaults">Restore Default Appearance</button>
      <p class="version">Chapters of Mine &middot; Version 0.2 (Phase 1)</p>
    </section>`;
}

export function bind(root) {
  const name = root.querySelector('#set-name');
  name?.addEventListener('input', () => setPrefs({ name: name.value }, { rerender: false }));

  root.addEventListener('click', async e => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.themeId) await switchTheme(t, e);
    else if (t.dataset.pref) await setPrefs({ [t.dataset.pref]: t.dataset.value });
    else if (t.dataset.reset) await setPrefs({ [t.dataset.reset]: null });
    else if (t.dataset.action === 'restore-defaults') {
      const ok = await confirmDialog({
        title: 'Restore the default appearance?',
        message: 'Theme, colors, fonts and decorations return to Luxury Cheetah. Your name and records are kept.',
        confirm: 'Restore Defaults'
      });
      if (ok) { await restoreDefaults(); toast('Default appearance restored'); }
    }
  });

  root.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.prefBool) setPrefs({ [t.dataset.prefBool]: t.checked });
    else if (t.dataset.prefSelect) setPrefs({ [t.dataset.prefSelect]: t.value });
    else if (t.dataset.prefColor) setPrefs({ [t.dataset.prefColor]: t.value });
    else if (t.dataset.prefRange) setPrefs({ [t.dataset.prefRange]: parseFloat(t.value) });
  });

  // Live preview while dragging the cheetah strength, without redrawing the page.
  root.querySelector('[data-pref-range]')?.addEventListener('input', e => {
    setPrefs({ patternStrength: parseFloat(e.target.value) }, { rerender: false });
  });
}
