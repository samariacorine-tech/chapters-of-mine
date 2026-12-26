// Settings: themes, colors, type, textures, cover and navigation.
// Every change applies at once and never touches personal records.
import { esc, roman, prefersReducedMotion } from '../util.js';
import { sectionById, sectionIndex, icon } from '../sections.js';
import { state, setPrefs, applyThemeChoice, restoreDefaults, render as redraw } from '../state.js';
import { THEMES, HEADING_FONTS, BODY_FONTS, TEXT_SIZES, BACKGROUNDS, COVERS, resolve } from '../themes.js';
import { coverBackground } from '../textures.js';
import { confirmDialog, toast, openSheet } from './dialogs.js';
import { createBackup, readBackup, restore, saveFile } from '../backup.js';
import { notificationsSupported, askNotificationPermission } from '../alerts.js';
import * as store from '../store.js';
import { $ } from '../util.js';
import { security, device, AUTO_LOCK, KINDS, setAutoLock, enrollFaceId, removeFaceId } from '../lock.js';
import { openPasscodeSheet, openTurnOffSheet } from './lock.js';
import { cloud } from '../sync.js';
import { openAccountSheet, openChangePasswordSheet, openSignOutSheet, syncStatusText, syncNowAndTell } from './account.js';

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
    <button class="theme-card${selected ? ' selected' : ''}" data-theme-id="${id}" aria-pressed="${selected}">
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

      ${cloud.available ? group('Account and Sync', cloud.signedIn ? `
        <div class="set-row"><span>Signed in as<br><small class="soft">${esc(cloud.email)}</small></span>
          ${cloud.needsSignIn ? `<button class="btn small primary" data-action="sign-in-again">Sign In Again</button>` : `<button class="btn small" data-action="sync-now">${icon('repeat', 16)} Sync Now</button>`}</div>
        <p class="sync-status ${esc(cloud.status)}" role="status">${esc(syncStatusText())}</p>
        <div class="set-row"><button class="btn small" data-action="change-password">Change Password</button>
          <button class="btn small danger-outline" data-action="sign-out">Sign Out</button></div>` : `
        <p class="field-note">Sign in to keep the same notebook on your iPad, phone and any other device.</p>
        <div class="set-row"><button class="btn small" data-action="sign-in">Sign In</button>
          <button class="btn small primary" data-action="create-account">Create Account</button></div>`,
        'Your notebook is locked with your password before it leaves this device, so only you can read it. Each person who uses Chapters of Mine has their own account and notebook.') : ''}

      ${group('App Lock', security.enabled ? `
        <div class="set-row"><span>App Lock<br><small class="soft">On, with a ${esc(KINDS[security.kind].name.toLowerCase())}</small></span>
          <button class="btn small" data-action="lock-now">${icon('lock', 16)} Lock Now</button></div>
        ${device.faceId ? `<label class="switch-row"><span>Unlock with Face ID<br><small class="soft">Your passcode always works too</small></span>
          <input type="checkbox" class="switch" data-faceid${security.faceId ? ' checked' : ''}></label>`
          : '<p class="field-note">Face ID is not available in this browser. On iPad, open Chapters of Mine from its Home Screen icon in Safari to use it.</p>'}
        <label class="set-row"><span>Lock automatically</span>
          <select data-autolock aria-label="Lock automatically">${Object.entries(AUTO_LOCK).map(([k, v]) => `<option value="${k}"${Number(k) === security.autoLock ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
        <div class="set-row"><button class="btn small" data-action="change-pass">Change Passcode</button>
          <button class="btn small danger-outline" data-action="lock-off">Turn Off App Lock</button></div>` : `
        <div class="set-row"><span>App Lock<br><small class="soft">Off. Anyone with this device can open the app.</small></span>
          <button class="btn small primary" data-action="lock-on">${icon('lock', 16)} Turn On</button></div>`,
        'The lock asks for your passcode or Face ID each time you come back. Your passcode is stored only as a scrambled code that cannot be turned back into the passcode. Backups never include it.')}

      ${group('Your Data', `
        <p class="privacy">${icon('shield', 22)} <span>${cloud.signedIn ? 'Your notebook is on this device and, locked with your password, in your account, so your signed-in devices stay the same.' : 'Everything you write stays on this device until you sign in. Without an account, your phone and iPad each keep their own separate copy.'}</span></p>
        <div class="set-row"><span>Last backup<br><small class="soft">${state.ui.lastBackup ? esc(new Date(state.ui.lastBackup).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })) : 'No backup yet'}</small></span>
          <button class="btn small" data-action="backup">${icon('download', 16)} Make a Backup</button></div>
        <div class="set-row"><span>Restore<br><small class="soft">Bring back everything from a backup file</small></span>
          <label class="btn small">${icon('upload', 16)} Restore from Backup<input type="file" class="sr" data-restore accept=".chapters,application/json,.json"></label></div>`,
        'A backup is one file you keep in the Files app or iCloud Drive. Use it to move your entries to a new device or to bring them back if this one is lost.')}

      ${group('Event Alerts', `
        <p class="field-note">While Chapters of Mine is open, event alerts appear at the top of the screen. For alerts when the app is closed, open an event and tap Add to Calendar App.</p>
        ${notificationsSupported() ? `<div class="set-row"><span>Device notifications</span>${Notification.permission === 'granted' ? '<span class="soft">Allowed</span>' : Notification.permission === 'denied' ? '<span class="soft">Turned off in device Settings</span>' : '<button class="btn small" data-action="notify">Allow</button>'}</div>` : ''}`)}

      <button class="btn danger-outline" data-action="restore-defaults">Restore Default Appearance</button>
      <p class="version">Chapters of Mine &middot; Version 1.2 (Sign-in and Sync)</p>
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
    else if (t.dataset.action === 'backup') openBackupSheet();
    else if (t.dataset.action === 'lock-on') openPasscodeSheet({ onDone: () => redraw({ keepScroll: true }) });
    else if (t.dataset.action === 'change-pass') openPasscodeSheet({ change: true, onDone: () => redraw({ keepScroll: true }) });
    else if (t.dataset.action === 'lock-off') openTurnOffSheet({ onDone: () => redraw({ keepScroll: true }) });
    else if (t.dataset.action === 'sign-in') openAccountSheet();
    else if (t.dataset.action === 'sign-in-again') openAccountSheet({ email: cloud.email });
    else if (t.dataset.action === 'create-account') openAccountSheet({ create: true });
    else if (t.dataset.action === 'sync-now') syncNowAndTell();
    else if (t.dataset.action === 'change-password') openChangePasswordSheet();
    else if (t.dataset.action === 'sign-out') openSignOutSheet();
    else if (t.dataset.action === 'lock-now') window.dispatchEvent(new Event('chapters:lock'));
    else if (t.dataset.action === 'notify') {
      const r = await askNotificationPermission();
      toast(r === 'granted' ? 'Notifications allowed' : 'Notifications not allowed');
      setPrefs({}, { rerender: true });
    }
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
    else if (t.hasAttribute('data-autolock')) setAutoLock(t.value).then(() => toast(`Locks ${AUTO_LOCK[t.value].toLowerCase()}`));
    else if (t.hasAttribute('data-faceid')) toggleFaceId(t);
    else if (t.dataset.prefRange) setPrefs({ [t.dataset.prefRange]: parseFloat(t.value) });
    else if (t.hasAttribute('data-restore') && t.files[0]) { const f = t.files[0]; t.value = ''; startRestore(f); }
  });

  // Live preview while dragging the cheetah strength, without redrawing the page.
  root.querySelector('[data-pref-range]')?.addEventListener('input', e => {
    setPrefs({ patternStrength: parseFloat(e.target.value) }, { rerender: false });
  });
}

async function toggleFaceId(box) {
  if (!box.checked) { await removeFaceId(); toast('Face ID unlock is off'); return; }
  try {
    await enrollFaceId(state.prefs.name);
    toast('Face ID unlock is on');
  } catch (err) {
    box.checked = false;
    toast(err?.name === 'NotAllowedError' ? 'Face ID was not set up' : 'Face ID could not be set up on this device');
  }
}

// ---------- Backup and restore ----------

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const summaryText = s => {
  const parts = [count(s.entries, 'journal entry', 'journal entries'), count(s.events, 'event', 'events'), count(s.categories, 'category', 'categories')];
  if (s.folders) parts.push(count(s.folders, 'folder', 'folders'));
  if (s.meals) parts.push(count(s.meals, 'meal', 'meals'));
  if (s.periods || s.wellnessDays) parts.push(`${count(s.periods || 0, 'period', 'periods')} and ${count(s.wellnessDays || 0, 'wellness day', 'wellness days')}`);
  if (s.workouts) parts.push(count(s.workouts, 'workout', 'workouts'));
  if (s.routines) parts.push(count(s.routines, 'routine', 'routines'));
  if (s.exercises) parts.push(count(s.exercises, 'custom exercise', 'custom exercises'));
  if (s.files) parts.push(count(s.files, 'file', 'files'));
  if (s.studies) parts.push(count(s.studies, 'Bible study', 'Bible studies'));
  if (s.prayers) parts.push(count(s.prayers, 'prayer', 'prayers'));
  if (s.todos) parts.push(count(s.todos, 'to-do', 'to-dos'));
  if (s.listItems) parts.push(count(s.listItems, 'list item', 'list items'));
  if (s.paychecks) parts.push(count(s.paychecks, 'paycheck', 'paychecks'));
  if (s.boards) parts.push(count(s.boards, 'vision board', 'vision boards'));
  return parts.join(', ') + ' and your settings';
};

export function openBackupSheet() {
  openSheet({
    title: 'Make a Backup',
    build(sheet, close) {
      const body = $('.sheet-body', sheet);
      body.innerHTML = `
        <section class="form-group">
          <p>Your backup holds every journal entry, event, file, meal, wellness log, Bible study and setting on this device.</p>
          <label class="switch-row"><span>Lock with a password</span><input type="checkbox" class="switch" id="bk-lock" checked></label>
          <div id="bk-pw">
            <label class="field"><span>Password</span><input type="password" id="bk-p1" autocomplete="new-password" minlength="4"></label>
            <label class="field"><span>Type it again</span><input type="password" id="bk-p2" autocomplete="new-password"></label>
            <p class="field-note">Write this password down somewhere safe. Without it, nobody can open the backup, including you.</p>
          </div>
          <button class="btn primary" data-bk="make">Create Backup File</button>
        </section>
        <section class="form-group" id="bk-ready" hidden>
          <h3>Your backup is ready</h3>
          <p id="bk-summary" class="soft"></p>
          <button class="btn primary" data-bk="save">${icon('download', 18)} Save Backup File</button>
          <p class="field-note">On iPad and iPhone, choose Save to Files, then pick iCloud Drive or a folder on the device.</p>
        </section>`;
      const lock = $('#bk-lock', body);
      lock.addEventListener('change', () => { $('#bk-pw', body).hidden = !lock.checked; });
      let file = null;
      body.addEventListener('click', async e => {
        const b = e.target.closest('[data-bk]');
        if (!b) return;
        if (b.dataset.bk === 'make') {
          let pw = '';
          if (lock.checked) {
            pw = $('#bk-p1', body).value;
            if (pw.length < 4) { toast('Please use at least 4 characters'); return; }
            if (pw !== $('#bk-p2', body).value) { toast('The two passwords do not match'); return; }
          }
          b.disabled = true; b.textContent = 'Preparing\u2026';
          try {
            const result = await createBackup(pw);
            file = result.file;
            state.ui.lastBackup = new Date().toISOString();
            $('#bk-summary', body).textContent = `${summaryText(result.summary)}${pw ? ', locked with your password' : ''}.`;
            b.closest('section').hidden = true;
            $('#bk-ready', body).hidden = false;
          } catch (err) {
            console.warn(err);
            toast('The backup could not be made. Please try again.');
            b.disabled = false; b.textContent = 'Create Backup File';
          }
        } else if (b.dataset.bk === 'save' && file) {
          const r = await saveFile(file);
          if (r !== 'cancelled') { toast('Backup saved'); close(); setPrefs({}, { rerender: true }); }
        }
      });
    }
  });
}

async function startRestore(file) {
  let backup;
  try { backup = await readBackup(file); } catch (err) { toast(err.message); return; }
  openSheet({
    title: 'Restore',
    build(sheet, close) {
      const body = $('.sheet-body', sheet);
      const when = backup.created ? backup.created.toLocaleString(undefined, { dateStyle: 'long', timeStyle: 'short' }) : 'an unknown date';
      body.innerHTML = `
        <section class="form-group">
          <p>This backup was made on <strong>${esc(when)}</strong>.</p>
          ${backup.locked ? `<label class="field"><span>Backup password</span><input type="password" id="rs-pw" autocomplete="current-password"></label>` : ''}
          <button class="btn primary" data-rs="open">${backup.locked ? 'Unlock Backup' : 'Continue'}</button>
        </section>
        <section class="form-group" id="rs-ready" hidden>
          <h3>Ready to restore</h3>
          <p id="rs-summary"></p>
          <p class="danger-text">Restoring replaces everything now on this device with the backup. Make a backup of this device first if you want to keep anything here.</p>
          <button class="btn danger" data-rs="restore">Replace and Restore</button>
        </section>`;
      let opened = null;
      body.addEventListener('click', async e => {
        const b = e.target.closest('[data-rs]');
        if (!b) return;
        if (b.dataset.rs === 'open') {
          try { opened = await backup.open($('#rs-pw', body)?.value || ''); }
          catch (err) { toast(err.message); return; }
          $('#rs-summary', body).textContent = `It holds ${summaryText(opened.summary)}.`;
          b.closest('section').hidden = true;
          $('#rs-ready', body).hidden = false;
        } else if (b.dataset.rs === 'restore' && opened) {
          const ok = await confirmDialog({ title: 'Replace everything on this device?', message: 'Your current entries and settings here will be replaced by the backup. This cannot be undone.', confirm: 'Restore' });
          if (!ok) return;
          try {
            await restore(opened.data);
            await store.set('restoredAt', new Date().toISOString());
            close();
            toast('Backup restored');
            setTimeout(() => location.reload(), 700);
          } catch (err) {
            console.warn(err);
            toast('The backup could not be restored. Nothing was changed.');
          }
        }
      });
    }
  });
}
