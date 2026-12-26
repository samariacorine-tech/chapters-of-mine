// Elegant in-app dialogs (sheets and confirmations) built into the page.
import { esc } from '../util.js';

const layer = () => document.getElementById('layer');
let lastFocus = null;

/** Opens a sheet. Returns a close function. `build(sheetEl, close)` fills it. */
export function openSheet({ title, label, wide = false, build, onClose, beforeClose }) {
  lastFocus = document.activeElement;
  const wrap = document.createElement('div');
  wrap.className = 'sheet-backdrop';
  wrap.innerHTML = `
    <div class="sheet${wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(label || title)}">
      <header class="sheet-head">
        <button class="text-btn" data-sheet="cancel">Cancel</button>
        <h2>${esc(title)}</h2>
        <span class="sheet-head-end"></span>
      </header>
      <div class="sheet-body"></div>
    </div>`;
  layer().appendChild(wrap);
  document.body.classList.add('sheet-open');
  const sheet = wrap.querySelector('.sheet');
  const close = () => {
    wrap.classList.add('closing');
    document.body.classList.remove('sheet-open');
    setTimeout(() => wrap.remove(), 220);
    document.removeEventListener('keydown', onKey);
    onClose?.();
    lastFocus?.focus?.();
  };
  // Cancel, Escape or a tap outside: ask `beforeClose` first, so unsaved writing is not lost by accident.
  const tryClose = async () => { if (!beforeClose || (await beforeClose()) !== false) close(); };
  const onKey = e => { if (e.key === 'Escape' && !layer().querySelector('.confirm-backdrop')) tryClose(); };
  document.addEventListener('keydown', onKey);
  wrap.addEventListener('click', e => {
    if (e.target === wrap || e.target.closest('[data-sheet="cancel"]')) tryClose();
  });
  build(sheet, close);
  requestAnimationFrame(() => sheet.querySelector('input, select, textarea, button:not([data-sheet])')?.focus({ preventScroll: true }));
  return close;
}

/** A confirmation dialog. Resolves true when confirmed. */
export function confirmDialog({ title, message, confirm = 'Delete', cancel = 'Cancel', destructive = true }) {
  return new Promise(resolve => {
    const wrap = document.createElement('div');
    wrap.className = 'confirm-backdrop';
    wrap.innerHTML = `
      <div class="confirm glass" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-msg">
        <h3 id="confirm-title">${esc(title)}</h3>
        <p id="confirm-msg">${esc(message)}</p>
        <div class="confirm-actions">
          <button class="btn" data-c="no">${esc(cancel)}</button>
          <button class="btn ${destructive ? 'danger' : 'primary'}" data-c="yes">${esc(confirm)}</button>
        </div>
      </div>`;
    layer().appendChild(wrap);
    const done = value => {
      wrap.remove();
      document.removeEventListener('keydown', onKey);
      resolve(value);
    };
    const onKey = e => { if (e.key === 'Escape') done(false); };
    document.addEventListener('keydown', onKey);
    wrap.addEventListener('click', e => {
      const b = e.target.closest('[data-c]');
      if (b) done(b.dataset.c === 'yes');
      else if (e.target === wrap) done(false);
    });
    wrap.querySelector('[data-c="no"]').focus();
  });
}

/** A brief message at the bottom of the screen. */
export function toast(message) {
  const t = document.createElement('div');
  t.className = 'toast glass';
  t.setAttribute('role', 'status');
  t.textContent = message;
  layer().appendChild(t);
  setTimeout(() => t.classList.add('out'), 2200);
  setTimeout(() => t.remove(), 2600);
}
