// The lock screen, and the sheets for setting, changing and turning off the passcode.
import { esc } from '../util.js';
import { icon } from '../sections.js';
import { state } from '../state.js';
import { coverBackground } from '../textures.js';
import { security, KINDS, checkPasscode, waitSeconds, unlockWithFaceId, validPasscode, setPasscode, turnOff } from '../lock.js';
import { openSheet, confirmDialog, toast } from './dialogs.js';
import * as store from '../store.js';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'face', '0', 'back'];
const LETTERS = { 2: 'ABC', 3: 'DEF', 4: 'GHI', 5: 'JKL', 6: 'MNO', 7: 'PQRS', 8: 'TUV', 9: 'WXYZ' };

/** Draws the lock screen into `root` and resolves once the right passcode or Face ID is given. */
export function showLockScreen(container) {
  return new Promise(resolve => {
    // A fresh element each time, so listeners never pile up on the page.
    const root = document.createElement('div');
    container.replaceChildren(root);
    const digits = KINDS[security.kind]?.digits || 0;
    const name = state.prefs.name ? `, ${esc(state.prefs.name)}` : '';
    root.innerHTML = `
      <div class="lock" role="dialog" aria-modal="true" aria-label="Chapters of Mine is locked" style="--lock-cover:${coverBackground('cheetahLeather', 0.85)}">
        <div class="lock-card glass">
          <div class="boot-seal lock-seal">C</div>
          <p class="eyebrow lock-brand">Chapters of Mine</p>
          <h1 class="lock-title">Welcome back to your story${name}.</h1>
          <p class="lock-msg" id="lock-msg" aria-live="assertive">${digits ? 'Enter your passcode' : 'Enter your password'}</p>
          ${digits ? `
            <div class="lock-dots" aria-hidden="true">${'<i></i>'.repeat(digits)}</div>
            <div class="keypad" role="group" aria-label="Passcode keypad">
              ${KEYS.map(k => k === 'face'
                ? '<span></span>'
                : k === 'back' ? `<button class="key key-fn" data-back aria-label="Delete">${icon('backspace', 24)}</button>`
                : `<button class="key" data-key="${k}" aria-label="${k}"><b>${k}</b><small>${LETTERS[k] || '&nbsp;'}</small></button>`).join('')}
            </div>` : `
            <form class="lock-text" data-text-form>
              <label class="field"><span class="sr">Password</span><input type="password" id="lock-input" autocomplete="current-password" autocapitalize="off" spellcheck="false" placeholder="Password"></label>
              <button class="btn primary" type="submit">Unlock</button>
            </form>
            ${security.faceId ? `<button class="btn ghost lock-face" data-face>${icon('face', 20)} Unlock with Face ID</button>` : ''}`}
          ${digits && security.faceId ? `<button class="btn ghost lock-face" data-face>${icon('face', 20)} Unlock with Face ID</button>` : ''}
          <button class="lock-forgot" data-forgot>Forgot passcode?</button>
        </div>
      </div>`;

    const msg = root.querySelector('#lock-msg');
    const dots = [...root.querySelectorAll('.lock-dots i')];
    const input = root.querySelector('#lock-input');
    let entry = '';
    let busy = false;
    let timer = null;

    const showDots = () => dots.forEach((d, i) => d.classList.toggle('on', i < entry.length));
    const setMsg = (text, bad = false) => { msg.textContent = text; msg.classList.toggle('bad', bad); };
    const shake = () => { const c = root.querySelector('.lock-card'); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); };
    const done = () => { clearInterval(timer); document.removeEventListener('keydown', onKey); resolve(); };

    function countdown() {
      clearInterval(timer);
      const tick = () => {
        const w = waitSeconds();
        root.querySelectorAll('.key, [data-text-form] button, #lock-input').forEach(b => { b.disabled = w > 0; });
        if (w > 0) setMsg(`Too many tries. Try again in ${w >= 60 ? `${Math.ceil(w / 60)} min` : `${w} sec`}.`, true);
        else { clearInterval(timer); setMsg(digits ? 'Enter your passcode' : 'Enter your password'); }
      };
      tick();
      timer = setInterval(tick, 1000);
    }

    async function attempt(pass) {
      busy = true;
      setMsg('Checking…');
      const r = await checkPasscode(pass);
      busy = false;
      entry = ''; showDots(); if (input) input.value = '';
      if (r === true) { done(); return; }
      shake();
      if (r && r.wait) countdown();
      else setMsg(`Wrong passcode. ${5 - security.failures > 0 ? `${5 - security.failures} ${5 - security.failures === 1 ? 'try' : 'tries'} before a short wait.` : ''}`, true);
    }

    function press(k) {
      if (busy || waitSeconds()) return;
      if (k === 'back') entry = entry.slice(0, -1);
      else if (entry.length < digits) entry += k;
      showDots();
      if (entry.length === digits) attempt(entry);
    }

    function onKey(e) {
      if (!digits || document.querySelector('#layer .sheet')) return;
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') press('back');
    }
    document.addEventListener('keydown', onKey);

    async function face() {
      if (waitSeconds()) return;
      try {
        if (await unlockWithFaceId()) { done(); return; }
        setMsg('Face ID did not match. Use your passcode.', true);
      } catch (err) {
        console.warn('Face ID:', err?.name, err?.message);
        setMsg('Face ID was cancelled. Use your passcode.');
      }
    }

    root.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.key) press(b.dataset.key);
      else if (b.hasAttribute('data-back')) press('back');
      else if (b.hasAttribute('data-face')) face();
      else if (b.hasAttribute('data-forgot')) forgot();
    });
    root.querySelector('[data-text-form]')?.addEventListener('submit', e => {
      e.preventDefault();
      if (!busy && input.value) attempt(input.value);
    });

    if (waitSeconds()) countdown();
    input?.focus();
  });
}

/** Erases everything after two clear confirmations. A backup file can bring it all back. */
async function forgot() {
  const ok = await confirmDialog({
    title: 'Forgot your passcode?',
    message: 'The passcode cannot be recovered, because it is never stored. The only way in is to erase everything in Chapters of Mine on this device and start fresh. If you made a backup, you can restore it afterward.',
    confirm: 'Erase and Start Fresh'
  });
  if (!ok) return;
  openSheet({
    title: 'Erase everything?',
    build(sheet, close) {
      sheet.querySelector('.sheet-body').insertAdjacentHTML('beforeend', `
        <p>Type <strong>ERASE</strong> to erase every entry, list, file and setting on this device.</p>
        <label class="field"><span class="sr">Type ERASE</span><input id="erase-word" autocapitalize="characters" autocomplete="off" placeholder="ERASE"></label>
        <div class="event-actions"><button class="btn danger" data-erase disabled>Erase Everything</button></div>`);
      const word = sheet.querySelector('#erase-word');
      const btn = sheet.querySelector('[data-erase]');
      word.addEventListener('input', () => { btn.disabled = word.value.trim().toUpperCase() !== 'ERASE'; });
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        await store.eraseEverything();
        close();
        location.reload();
      });
      word.focus();
    }
  });
}

// ---------- Settings sheets ----------

const kindChoice = current => `
  <div class="segmented" role="radiogroup" aria-label="Passcode type">
    ${Object.entries(KINDS).map(([k, v]) => `<button type="button" role="radio" aria-checked="${current === k}" data-kind="${k}">${esc(v.name)}</button>`).join('')}
  </div>`;

const passField = (id, label, kind) => `
  <label class="field"><span>${esc(label)}</span>
    <input type="password" id="${id}" ${kind === 'text' ? 'autocomplete="new-password" autocapitalize="off"' : `inputmode="numeric" pattern="[0-9]*" maxlength="${KINDS[kind].digits}" autocomplete="off"`} spellcheck="false"></label>`;

/** Turns the lock on, or changes the passcode (asks for the current one first). */
export function openPasscodeSheet({ change = false, onDone } = {}) {
  let kind = change ? security.kind : 'pin6';
  openSheet({
    title: change ? 'Change Passcode' : 'Turn On App Lock',
    build(sheet, close) {
      const draw = () => {
        const body = sheet.querySelector('.pass-body') || sheet.querySelector('.sheet-body').appendChild(Object.assign(document.createElement('div'), { className: 'pass-body' }));
        body.innerHTML = `
          ${change ? passField('pc-current', 'Current passcode', security.kind) : '<p class="field-note">Choose a passcode you will remember. It is never saved as you type it, so it cannot be looked up or recovered.</p>'}
          <p class="field-label">Type of passcode</p>
          ${kindChoice(kind)}
          ${passField('pc-new', change ? 'New passcode' : 'Passcode', kind)}
          ${passField('pc-again', 'Enter it again', kind)}
          <p class="form-error" id="pc-error" role="alert"></p>
          <div class="event-actions"><button class="btn primary" data-save>${change ? 'Change Passcode' : 'Turn On'}</button></div>`;
        body.querySelector(change ? '#pc-current' : '#pc-new').focus();
      };
      draw();
      sheet.addEventListener('click', async e => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.kind) { kind = b.dataset.kind; draw(); return; }
        if (!b.hasAttribute('data-save')) return;
        const err = sheet.querySelector('#pc-error');
        const val = id => sheet.querySelector(id)?.value || '';
        if (change) {
          const r = await checkPasscode(val('#pc-current'));
          if (r !== true) { err.textContent = r && r.wait ? `Too many tries. Wait ${r.wait} seconds.` : 'The current passcode is not right.'; return; }
        }
        const pass = val('#pc-new');
        if (!validPasscode(pass, kind)) { err.textContent = kind === 'text' ? 'Use at least 4 letters or numbers.' : `Use exactly ${KINDS[kind].digits} numbers.`; return; }
        if (pass !== val('#pc-again')) { err.textContent = 'The two passcodes do not match.'; return; }
        b.disabled = true; b.textContent = 'Saving…';
        await setPasscode(pass, kind);
        close();
        toast(change ? 'Passcode changed' : 'App Lock is on');
        onDone?.();
      });
    }
  });
}

/** Asks for the passcode before turning the lock off. */
export function openTurnOffSheet({ onDone } = {}) {
  openSheet({
    title: 'Turn Off App Lock',
    build(sheet, close) {
      sheet.querySelector('.sheet-body').insertAdjacentHTML('beforeend', `
        <p class="field-note">Anyone holding this device will be able to open Chapters of Mine.</p>
        ${passField('off-pass', 'Passcode', security.kind)}
        <p class="form-error" id="off-error" role="alert"></p>
        <div class="event-actions"><button class="btn danger" data-off>Turn Off</button></div>`);
      sheet.querySelector('#off-pass').focus();
      sheet.querySelector('[data-off]').addEventListener('click', async () => {
        const r = await checkPasscode(sheet.querySelector('#off-pass').value);
        if (r !== true) { sheet.querySelector('#off-error').textContent = r && r.wait ? `Too many tries. Wait ${r.wait} seconds.` : 'That passcode is not right.'; return; }
        await turnOff();
        close();
        toast('App Lock is off');
        onDone?.();
      });
    }
  });
}
