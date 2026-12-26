// Vision Board: a bulletin board for photos, sticky notes, stickers and words,
// with themed backgrounds, borders and pushpins.
import { esc, roman } from '../util.js';
import { icon, sectionIndex, sectionById } from '../sections.js';
import { state, render as rerender } from '../state.js';
import * as store from '../store.js';
import { cheetahTile, grainTile, linenTile } from '../textures.js';
import { boards, newBoard, saveBoard, deleteBoard, duplicateBoard, addPhoto, newItem, BOARD_W, BOARD_H, BACKGROUNDS, BORDERS, PINS, NOTE_COLORS, NOTE_FONTS, TEXT_COLORS, FRAMES } from '../board.js';
import { STICKERS, EMOJI, stickerHTML, stickerName } from '../stickers.js';
import { openSheet, confirmDialog, toast } from './dialogs.js';

const ui = () => (state.ui.board ||= { open: null, sel: null, panel: 'add', removed: null });
const current = () => boards.list.find(b => b.id === ui().open) || null;

// ---------- Looks ----------

export function surfaceBackground(key) {
  switch (key) {
    case 'cork': return `${grainTile('#5A3A16', 0.32, 1.6, 31)}, radial-gradient(circle at 30% 20%, #E2BD82, #C69A5C 60%, #B4864B)`;
    case 'linen': return `${linenTile('#8C7357', 0.1)}, linear-gradient(160deg, #FBF6EC, #EFE5D2)`;
    case 'marble': return `linear-gradient(115deg, transparent 38%, rgba(176,141,71,.22) 39%, transparent 41%), linear-gradient(35deg, transparent 58%, rgba(120,110,100,.12) 59%, transparent 61.5%), linear-gradient(150deg, transparent 70%, rgba(176,141,71,.16) 71%, transparent 72.5%), radial-gradient(circle at 70% 30%, #FFFDF8, #F1E9DB)`;
    case 'blush': return `${grainTile('#FFFFFF', 0.12, 0.6, 13)}, linear-gradient(135deg, #F7E3DE, #E9C6BF 55%, #F3D9D3)`;
    case 'cheetah': return `linear-gradient(rgba(251,243,226,.45), rgba(251,243,226,.45)), ${cheetahTile('#E3BE86', '#3A2616', 0.55, 0.8, 41)}`;
    case 'noir': return `${grainTile('#E9CF86', 0.18, 0.5, 17)}, radial-gradient(circle at 50% 35%, #2C2622, #141210)`;
    case 'espresso': return `${grainTile('#000000', 0.22, 1, 5)}, linear-gradient(#6B4A33, #3B2A20)`;
    default: return `${grainTile('#B08D47', 0.14, 0.45, 23)}, radial-gradient(circle at 50% 40%, #FFF9EE, #F3E7CF 70%, #EBDCBC)`;
  }
}

const GOLD_FOIL = 'linear-gradient(135deg, #F5E3A8, #C9A24E 30%, #EED79A 50%, #A47E36 75%, #E7CC85)';
function borderBackground(key) {
  switch (key) {
    case 'gold': case 'ornate': return GOLD_FOIL;
    case 'double': return `linear-gradient(#FBF3E2, #FBF3E2) padding-box, ${GOLD_FOIL}`;
    case 'pearls': return 'radial-gradient(circle at 40% 35%, #FFFFFF 0 30%, #EDE6DA 55%, #C9BFAF 75%, transparent 77%) 0 0 / calc(var(--u) * 22) calc(var(--u) * 22), linear-gradient(#F4EEE3, #E8DFD0)';
    case 'wood': return 'repeating-linear-gradient(92deg, rgba(0,0,0,.08) 0 3px, transparent 3px 11px), linear-gradient(135deg, #7A4E2C, #4B2E19 50%, #6E4426)';
    case 'cheetah': return cheetahTile('#D7A764', '#20150D', 0.7, 0.5, 7);
    case 'ribbon': return 'linear-gradient(135deg, #F2C9C6, #E5A9A6 40%, #F7D9D6 60%, #DB9B98)';
    default: return 'transparent';
  }
}

const ORNATE_CORNER = encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F5E3A8"/><stop offset=".5" stop-color="#B8913F"/><stop offset="1" stop-color="#E9CF86"/></linearGradient></defs><path d="M4 56V18C4 10 10 4 18 4h38" fill="none" stroke="url(#g)" stroke-width="5"/><path d="M14 46c0-18 10-30 32-32-8 6-14 10-16 18 8-4 14-2 18 2-10 0-16 4-20 12" fill="none" stroke="url(#g)" stroke-width="3" stroke-linecap="round"/><circle cx="14" cy="14" r="5" fill="url(#g)"/></svg>');

function pinHTML(kind) {
  if (!kind || kind === 'none') return '';
  if (kind === 'clip') return `<span class="pin pin-clip" aria-hidden="true"><svg viewBox="0 0 24 60"><path d="M7 52V10a5 5 0 0 1 10 0v38a3 3 0 0 1-6 0V14" fill="none" stroke="#B08D47" stroke-width="2.6" stroke-linecap="round"/></svg></span>`;
  return `<span class="pin pin-${kind}" aria-hidden="true"></span>`;
}

const U = n => `calc(var(--u) * ${Math.round(n * 10) / 10})`;

function itemLabel(it) {
  if (it.kind === 'photo') return `Photo${it.caption ? `: ${it.caption}` : ''}`;
  if (it.kind === 'note') return `Sticky note${it.text ? `: ${it.text.slice(0, 60)}` : ''}`;
  if (it.kind === 'sticker') return stickerName(it.sticker);
  return `Words: ${it.text}`;
}

function itemHTML(it, board, { selected = false, interactive = true, zi = 1 } = {}) {
  const pin = it.pin ?? board.pin;
  let body = '';
  if (it.kind === 'photo') {
    body = `<figure class="bp frame-${esc(it.frame)}"><span class="bp-img" style="aspect-ratio:${1 / (it.ratio || 1)}"><img data-blob="${esc(it.blobId)}" alt="${esc(it.caption || 'Photo')}"></span>${it.frame === 'polaroid' && it.caption ? `<figcaption>${esc(it.caption)}</figcaption>` : it.frame === 'polaroid' ? '<figcaption>&nbsp;</figcaption>' : ''}</figure>${it.frame !== 'polaroid' && it.caption ? `<span class="bp-cap">${esc(it.caption)}</span>` : ''}`;
  } else if (it.kind === 'note') {
    body = `<div class="bn font-${esc(it.font)}" style="--note:${NOTE_COLORS[it.color] || NOTE_COLORS.butter}">${esc(it.text || 'Tap Edit to write')}</div>`;
  } else if (it.kind === 'sticker') {
    body = `<div class="bs">${stickerHTML(it.sticker)}</div>`;
  } else {
    body = `<div class="bt font-${esc(it.font)}" style="color:${TEXT_COLORS[it.color] || TEXT_COLORS.gold}">${esc(it.text)}</div>`;
  }
  return `
    <div class="bi bi-${it.kind}${selected ? ' sel' : ''}" data-item="${esc(it.id)}"
      style="left:${U(it.x)};top:${U(it.y)};width:${U(it.w)};--rot:${it.rot || 0}deg;z-index:${zi}"
      ${interactive ? `tabindex="0" role="button" aria-label="${esc(itemLabel(it))}" aria-pressed="${selected}"` : 'aria-hidden="true"'}>
      ${body}${pinHTML(pin)}
      ${selected ? `<span class="bh bh-rot" data-handle="rot" title="Turn"></span><span class="bh bh-size" data-handle="size" title="Resize"></span>` : ''}
    </div>`;
}

/** The board itself. `interactive` false draws a still preview (library tiles, Today card). */
export function boardHTML(b, { interactive = false, sel = null } = {}) {
  const ornate = b.border === 'ornate' ? `<span class="orn tl"></span><span class="orn tr"></span><span class="orn bl"></span><span class="orn br"></span>` : '';
  const items = [...b.items].sort((a, c) => (a.z || 0) - (c.z || 0));
  return `<div class="bb-wrap">
    <div class="bb border-${esc(b.border)}${BACKGROUNDS[b.background]?.light === false ? ' dark' : ''}" style="--border-bg:${borderBackground(b.border)};--orn:url('data:image/svg+xml,${ORNATE_CORNER}')">
      ${ornate}
      ${b.border === 'ribbon' ? `<span class="ribbon-bow">${stickerHTML('bow')}</span>` : ''}
      <div class="bb-surface" style="background:${surfaceBackground(b.background)}" ${interactive ? 'data-surface' : ''}>
        ${items.map((it, i) => itemHTML(it, b, { selected: interactive && it.id === sel, interactive, zi: i + 1 })).join('')}
        ${interactive && !items.length ? '<p class="bb-empty">Add photos, notes and stickers from the panel. Drag them anywhere, then pin them in place.</p>' : ''}
      </div>
    </div></div>`;
}

// Photos are drawn from the device's own storage after the page appears.
const urls = new Map();
export async function loadImages(root) {
  for (const img of root.querySelectorAll('img[data-blob]')) {
    const id = img.dataset.blob;
    if (!urls.has(id)) {
      const entry = await store.getBlob(id);
      urls.set(id, entry ? URL.createObjectURL(entry.blob) : '');
    }
    if (urls.get(id)) img.src = urls.get(id);
  }
}

// ---------- Library ----------

function library() {
  const s = sectionById('board');
  return `
    <section class="board-page">
      <header class="page-head cal-head">
        <div>
          <p class="eyebrow">Chapter ${roman(sectionIndex('board') + 1)}</p>
          <h1 class="display">Vision Board</h1>
          <p class="motto">${esc(s.motto)}</p>
        </div>
        <button class="btn primary" data-new-board>${icon('plus', 18)} New Board</button>
      </header>
      ${boards.list.length ? `
        <div class="board-tiles">
          ${boards.list.map(b => `
            <article class="board-tile">
              <button class="board-open" data-open="${esc(b.id)}" aria-label="Open ${esc(b.name)}">${boardHTML(b)}</button>
              <div class="board-tile-foot">
                <span><strong>${esc(b.name)}</strong><small>${b.items.length} ${b.items.length === 1 ? 'piece' : 'pieces'}</small></span>
                <button class="round-btn" data-board-menu="${esc(b.id)}" aria-label="More for ${esc(b.name)}">${icon('pencil', 17)}</button>
              </div>
            </article>`).join('')}
        </div>` : `
        <div class="board-welcome">
          <p>Pin your dreams, goals and favorite moments: photos, sticky notes, stickers and words on a board in gold and cream.</p>
          <button class="btn primary" data-new-board>${icon('plus', 18)} Make My First Board</button>
        </div>`}
    </section>`;
}

// ---------- Editor ----------

const PANELS = { add: 'Add', theme: 'Theme', border: 'Border', pins: 'Pins' };

function panel(b, u) {
  const tabs = `<div class="segmented panel-tabs" role="tablist" aria-label="Board tools">${Object.entries(PANELS).map(([k, v]) => `<button role="tab" aria-selected="${u.panel === k}" data-panel="${k}">${v}</button>`).join('')}</div>`;
  let body = '';
  if (u.panel === 'add') {
    body = `
      <div class="add-row">
        <label class="add-btn">${icon('upload', 20)}<span>Photos</span><input type="file" class="sr" accept="image/*" multiple data-add-photo></label>
        <button class="add-btn" data-add="note">${icon('pencil', 20)}<span>Sticky Note</span></button>
        <button class="add-btn" data-add="text">${icon('tag', 20)}<span>Words</span></button>
      </div>
      <p class="panel-label">Gold stickers</p>
      <div class="sticker-grid">${Object.entries(STICKERS).map(([k, s]) => `<button class="sticker-btn" data-sticker="${k}" aria-label="Add ${esc(s.name)} sticker">${stickerHTML(k)}</button>`).join('')}</div>
      <p class="panel-label">Emoji stickers</p>
      <div class="sticker-grid emoji">${EMOJI.map(e => `<button class="sticker-btn" data-sticker="emo:${e}" aria-label="Add ${e} sticker">${e}</button>`).join('')}</div>`;
  } else if (u.panel === 'theme') {
    body = `<div class="look-grid">${Object.entries(BACKGROUNDS).map(([k, v]) => `
      <button class="look${b.background === k ? ' on' : ''}" data-bg="${k}" aria-pressed="${b.background === k}">
        <span class="look-swatch" style="background:${surfaceBackground(k)}"></span><span>${esc(v.name)}</span></button>`).join('')}</div>`;
  } else if (u.panel === 'border') {
    body = `<div class="look-grid">${Object.entries(BORDERS).map(([k, v]) => `
      <button class="look${b.border === k ? ' on' : ''}" data-border="${k}" aria-pressed="${b.border === k}">
        <span class="look-swatch border-swatch border-${k}" style="--border-bg:${borderBackground(k)};--orn:url('data:image/svg+xml,${ORNATE_CORNER}')"><i style="background:${surfaceBackground(b.background)}"></i></span><span>${esc(v)}</span></button>`).join('')}</div>`;
  } else {
    body = `<p class="panel-note">The pin used for new photos and notes. Change one piece with Edit.</p>
      <div class="look-grid pins">${Object.entries(PINS).map(([k, v]) => `
        <button class="look${b.pin === k ? ' on' : ''}" data-pin="${k}" aria-pressed="${b.pin === k}"><span class="pin-swatch">${pinHTML(k) || icon('close', 18)}</span><span>${esc(v)}</span></button>`).join('')}</div>
      <button class="btn small" data-pin-all>Use this pin on every photo and note</button>`;
  }
  return `<aside class="board-panel glass" aria-label="Board tools">${tabs}<div class="panel-body">${body}</div></aside>`;
}

function editor(b, u) {
  const sel = b.items.find(i => i.id === u.sel);
  return `
    <section class="board-page editing">
      <header class="board-bar">
        <button class="btn small ghost" data-close-board>${icon('chevronLeft', 18)} All Boards</button>
        <label class="board-name"><span class="sr">Board name</span><input id="board-name" value="${esc(b.name)}" maxlength="60"></label>
        <span class="board-saved soft" id="board-saved" aria-live="polite"></span>
      </header>
      <div class="board-work">
        <div class="board-stage">
          <div class="board-tools" role="toolbar" aria-label="Selected piece">
            ${sel ? `
              ${sel.kind !== 'sticker' ? `<button class="btn small" data-item-edit>${icon('pencil', 16)} Edit</button>` : ''}
              <button class="btn small" data-item-front>Bring Forward</button>
              <button class="btn small" data-item-copy>Copy</button>
              <button class="btn small danger-outline" data-item-remove>${icon('trash', 16)} Remove</button>`
            : u.removed ? `<button class="btn small" data-undo>Undo Remove</button><span class="soft">Tap a piece to move, turn or resize it.</span>`
            : '<span class="soft">Tap a piece to move, turn or resize it.</span>'}
          </div>
          ${boardHTML(b, { interactive: true, sel: u.sel })}
        </div>
        ${panel(b, u)}
      </div>
    </section>`;
}

export function render() {
  const u = ui();
  const b = current();
  if (!b) { u.open = null; return library(); }
  return editor(b, u);
}

// ---------- Saving ----------

let saveTimer = null;
function queueSave(root) {
  clearTimeout(saveTimer);
  const tag = root?.querySelector('#board-saved');
  if (tag) tag.textContent = 'Saving…';
  saveTimer = setTimeout(async () => {
    const b = current();
    if (!b) return;
    await saveBoard(b);
    const t = document.querySelector('#board-saved');
    if (t) t.textContent = 'Saved';
  }, 350);
}
async function flushSave() { clearTimeout(saveTimer); const b = current(); if (b) await saveBoard(b); }

async function purgeRemoved() {
  const u = ui();
  if (u.removed?.item.blobId) await store.deleteBlob(u.removed.item.blobId).catch(() => {});
  u.removed = null;
}

const redraw = () => rerender({ keepScroll: true });

function place(b, item) {
  item.z = Date.now();
  b.items.push(item);
  ui().sel = item.id;
}

// ---------- Edit sheets ----------

const seg = (name, options, current) => `<div class="segmented" role="radiogroup">${Object.entries(options).map(([k, v]) => `<button type="button" role="radio" aria-checked="${current === k}" data-${name}="${k}">${esc(v)}</button>`).join('')}</div>`;

function openItemEditor(b, it, root) {
  const draft = { ...it, pin: it.pin ?? b.pin };
  openSheet({
    title: it.kind === 'photo' ? 'Edit Photo' : it.kind === 'note' ? 'Edit Sticky Note' : 'Edit Words',
    build(sheet, close) {
      const body = sheet.querySelector('.sheet-body');
      const draw = () => {
        body.innerHTML = `<div class="form-group board-edit">
          ${it.kind === 'photo' ? `
            <label class="field"><span>Caption</span><input id="be-text" value="${esc(draft.caption)}" maxlength="80" placeholder="Optional"></label>
            <p class="field-label">Frame</p>${seg('frame', FRAMES, draft.frame)}` : ''}
          ${it.kind === 'note' ? `
            <label class="field"><span>Note</span><textarea id="be-text" rows="5" maxlength="400">${esc(draft.text)}</textarea></label>
            <p class="field-label">Paper</p>
            <div class="note-colors">${Object.entries(NOTE_COLORS).map(([k, c]) => `<button type="button" class="note-dot${draft.color === k ? ' on' : ''}" data-color="${k}" style="background:${c}" aria-label="${k}" aria-pressed="${draft.color === k}"></button>`).join('')}</div>
            <p class="field-label">Writing</p>${seg('font', NOTE_FONTS, draft.font)}` : ''}
          ${it.kind === 'text' ? `
            <label class="field"><span>Words</span><input id="be-text" value="${esc(draft.text)}" maxlength="60"></label>
            <p class="field-label">Style</p>${seg('font', NOTE_FONTS, draft.font)}
            <p class="field-label">Color</p>${seg('tcolor', { gold: 'Gold', ink: 'Espresso', cream: 'Cream', blush: 'Blush' }, draft.color)}` : ''}
          <p class="field-label">Pin</p>${seg('pin', PINS, draft.pin)}
          <div class="event-actions"><button class="btn primary" data-save>Save</button></div>
        </div>`;
      };
      draw();
      body.addEventListener('input', e => {
        if (e.target.id === 'be-text') { if (it.kind === 'photo') draft.caption = e.target.value; else draft.text = e.target.value; }
      });
      body.addEventListener('click', e => {
        const t = e.target.closest('button');
        if (!t) return;
        const d = t.dataset;
        if (d.frame) draft.frame = d.frame;
        else if (d.color) draft.color = d.color;
        else if (d.font) draft.font = d.font;
        else if (d.tcolor) draft.color = d.tcolor;
        else if (d.pin) draft.pin = d.pin;
        else if (t.hasAttribute('data-save')) {
          Object.assign(it, draft);
          if (it.kind === 'text' && !it.text.trim()) it.text = 'Dream big';
          close(); queueSave(root); redraw();
          return;
        } else return;
        const keep = body.querySelector('#be-text')?.value;
        draw();
        const f = body.querySelector('#be-text'); if (f && keep != null) f.value = keep;
      });
    }
  });
}

function openBoardMenu(id) {
  const b = boards.list.find(x => x.id === id);
  if (!b) return;
  openSheet({
    title: b.name,
    build(sheet, close) {
      sheet.querySelector('.sheet-body').innerHTML = `<div class="form-group">
        <label class="field"><span>Name</span><input id="bm-name" value="${esc(b.name)}" maxlength="60"></label>
        <div class="event-actions">
          <button class="btn danger-outline" data-bm="delete">${icon('trash', 16)} Delete</button>
          <button class="btn" data-bm="copy">Duplicate</button>
          <button class="btn primary" data-bm="save">Save</button>
        </div></div>`;
      sheet.addEventListener('click', async e => {
        const t = e.target.closest('[data-bm]');
        if (!t) return;
        if (t.dataset.bm === 'save') { b.name = sheet.querySelector('#bm-name').value; await saveBoard(b); close(); redraw(); }
        else if (t.dataset.bm === 'copy') { await duplicateBoard(b.id); close(); toast('Board duplicated'); redraw(); }
        else if (t.dataset.bm === 'delete') {
          const ok = await confirmDialog({ title: `Delete “${b.name}”?`, message: `This removes the board and its ${b.items.length} ${b.items.length === 1 ? 'piece' : 'pieces'}, including its photos. This cannot be undone.`, confirm: 'Delete Board' });
          if (ok) { await deleteBoard(b.id); close(); toast('Board deleted'); redraw(); }
        }
      });
    }
  });
}

// ---------- Moving, turning and resizing ----------

function bindDrag(root, b) {
  const surface = root.querySelector('[data-surface]');
  if (!surface) return;
  let drag = null;
  const unit = () => (document.querySelector('[data-surface]') || surface).getBoundingClientRect().width / BOARD_W;

  surface.addEventListener('pointerdown', e => {
    const el = e.target.closest('.bi');
    const u = ui();
    if (!el) { if (u.sel) { u.sel = null; redraw(); } return; }
    const it = b.items.find(i => i.id === el.dataset.item);
    if (!it) return;
    const handle = e.target.closest('[data-handle]')?.dataset.handle || 'move';
    if (u.sel !== it.id) {
      u.sel = it.id;
      it.z = Date.now();
      redraw();
      // keep dragging on the freshly drawn piece
      const fresh = document.querySelector(`.bi[data-item="${CSS.escape(it.id)}"]`);
      if (!fresh) return;
      startDrag(fresh, it, 'move', e);
      return;
    }
    startDrag(el, it, handle, e);
  });

  function startDrag(el, it, mode, e) {
    e.preventDefault();
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    drag = { el, it, mode, x0: e.clientX, y0: e.clientY, sx: it.x, sy: it.y, sw: it.w, srot: it.rot || 0, cx, cy,
      a0: Math.atan2(e.clientY - cy, e.clientX - cx), d0: Math.hypot(e.clientX - cx, e.clientY - cy) || 1, moved: false };
    try { el.setPointerCapture(e.pointerId); } catch { /* fine */ }
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp, { once: true });
    el.addEventListener('pointercancel', onUp, { once: true });
  }

  function onMove(e) {
    if (!drag) return;
    const { el, it } = drag;
    const k = unit();
    if (drag.mode === 'move') {
      const dx = (e.clientX - drag.x0) / k, dy = (e.clientY - drag.y0) / k;
      if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true;
      const h = el.offsetHeight / k;
      it.x = Math.round(Math.min(BOARD_W - it.w, Math.max(0, drag.sx + dx)));
      it.y = Math.round(Math.min(BOARD_H - h, Math.max(0, drag.sy + dy)));
      el.style.left = U(it.x); el.style.top = U(it.y);
    } else if (drag.mode === 'rot') {
      const a = Math.atan2(e.clientY - drag.cy, e.clientX - drag.cx);
      let deg = drag.srot + (a - drag.a0) * 180 / Math.PI;
      if (Math.abs(deg % 90) < 3) deg = Math.round(deg / 90) * 90; // settle on straight
      it.rot = Math.round(deg);
      el.style.setProperty('--rot', `${it.rot}deg`);
      drag.moved = true;
    } else {
      const d = Math.hypot(e.clientX - drag.cx, e.clientY - drag.cy);
      it.w = Math.round(Math.min(900, Math.max(50, drag.sw * d / drag.d0)));
      // keep the centre still while growing
      it.x = Math.round(drag.sx - (it.w - drag.sw) / 2);
      el.style.width = U(it.w); el.style.left = U(it.x);
      drag.moved = true;
    }
  }

  function onUp() {
    if (!drag) return;
    drag.el.removeEventListener('pointermove', onMove);
    if (drag.moved) queueSave(root);
    drag = null;
  }

  surface.addEventListener('dblclick', e => {
    const el = e.target.closest('.bi');
    const it = el && b.items.find(i => i.id === el.dataset.item);
    if (it && it.kind !== 'sticker') openItemEditor(b, it, root);
  });

  surface.addEventListener('keydown', e => {
    const el = e.target.closest('.bi');
    if (!el) return;
    const it = b.items.find(i => i.id === el.dataset.item);
    if (!it) return;
    const step = e.shiftKey ? 25 : 5;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ui().sel = it.id; redraw(); document.querySelector(`.bi[data-item="${CSS.escape(it.id)}"]`)?.focus(); }
    else if (moves[e.key]) {
      e.preventDefault();
      it.x += moves[e.key][0]; it.y += moves[e.key][1];
      el.style.left = U(it.x); el.style.top = U(it.y);
      queueSave(root);
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && ui().sel === it.id) { e.preventDefault(); removeSelected(b, root); }
  });
}

async function removeSelected(b, root) {
  const u = ui();
  const i = b.items.findIndex(x => x.id === u.sel);
  if (i < 0) return;
  await purgeRemoved();
  const [item] = b.items.splice(i, 1);
  u.removed = { item };
  u.sel = null;
  queueSave(root); redraw();
}

// ---------- Binding ----------

export function bind(root) {
  const u = ui();
  const b = current();
  loadImages(root);

  root.addEventListener('click', async e => {
    const t = e.target.closest('button');
    if (!t) return;
    const d = t.dataset;
    if (t.hasAttribute('data-new-board')) {
      const nb = await saveBoard(newBoard(boards.list.length ? `Vision Board ${boards.list.length + 1}` : 'My Vision Board'));
      Object.assign(u, { open: nb.id, sel: null, panel: 'add', removed: null });
      redraw();
    }
    else if (d.open) { Object.assign(u, { open: d.open, sel: null, removed: null }); rerender(); }
    else if (d.boardMenu) openBoardMenu(d.boardMenu);
    if (!b) return;
    if (t.hasAttribute('data-close-board')) { await flushSave(); await purgeRemoved(); Object.assign(u, { open: null, sel: null }); rerender(); }
    else if (d.panel) { u.panel = d.panel; redraw(); }
    else if (d.add) { place(b, newItem(d.add, d.add === 'note' ? { pin: undefined } : {})); queueSave(root); redraw(); if (d.add !== 'sticker') { const it = b.items.at(-1); openItemEditor(b, it, root); } }
    else if (d.sticker) { place(b, newItem('sticker', { sticker: d.sticker })); queueSave(root); redraw(); }
    else if (d.bg) { b.background = d.bg; queueSave(root); redraw(); }
    else if (d.border) { b.border = d.border; queueSave(root); redraw(); }
    else if (d.pin) { b.pin = d.pin; queueSave(root); redraw(); }
    else if (t.hasAttribute('data-pin-all')) { for (const it of b.items) if (it.kind === 'photo' || it.kind === 'note') delete it.pin; queueSave(root); redraw(); toast(`${PINS[b.pin]} on every photo and note`); }
    else if (t.hasAttribute('data-item-edit')) { const it = b.items.find(i => i.id === u.sel); if (it) openItemEditor(b, it, root); }
    else if (t.hasAttribute('data-item-front')) { const it = b.items.find(i => i.id === u.sel); if (it) { it.z = Date.now(); queueSave(root); redraw(); } }
    else if (t.hasAttribute('data-item-copy')) {
      const it = b.items.find(i => i.id === u.sel);
      if (it) {
        const copy = { ...structuredClone(it), id: crypto.randomUUID?.() || String(Date.now()), x: it.x + 24, y: it.y + 24 };
        if (it.blobId) { const entry = await store.getBlob(it.blobId); if (entry) { copy.blobId = copy.id + '-img'; await store.putBlob(copy.blobId, entry.blob); } }
        place(b, copy); queueSave(root); redraw();
      }
    }
    else if (t.hasAttribute('data-item-remove')) removeSelected(b, root);
    else if (t.hasAttribute('data-undo') && u.removed) { place(b, u.removed.item); u.removed = null; queueSave(root); redraw(); }
  });

  if (!b) return;
  root.querySelector('#board-name')?.addEventListener('input', e => { b.name = e.target.value; queueSave(root); });
  root.querySelector('[data-add-photo]')?.addEventListener('change', async e => {
    const files = [...e.target.files].filter(f => f.type.startsWith('image/'));
    e.target.value = '';
    if (!files.length) return;
    toast(files.length === 1 ? 'Adding your photo…' : `Adding ${files.length} photos…`);
    for (const f of files) {
      try {
        const { blobId, ratio } = await addPhoto(f);
        place(b, newItem('photo', { blobId, ratio, pin: undefined }));
      } catch (err) { console.warn(err); toast(`${f.name} could not be added`); }
    }
    queueSave(root); redraw();
  });
  bindDrag(root, b);
}
