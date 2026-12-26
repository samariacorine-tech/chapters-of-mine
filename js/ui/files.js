// My Files: folders and files kept on this device, with import, rename, move, delete and preview.
import { esc, roman, $ } from '../util.js';
import { sectionIndex, icon } from '../sections.js';
import { state, render as rerender } from '../state.js';
import * as store from '../store.js';
import { library, childFolders, filesIn, pathTo, folderById, createFolder, importFile, renameItem, moveItem, moveTargets,
  deleteItem, deletionSummary, referencesTo, search, sizeLabel, kindOf } from '../files.js';
import { openStored } from './attachments.js';
import { openSheet, confirmDialog, toast } from './dialogs.js';

const KIND_ICONS = { image: 'share', pdf: 'journal', text: 'pencil', video: 'clock', audio: 'bell', other: 'clip' };
const thumbs = new Map();

function ui() {
  if (!state.ui.files) state.ui.files = { folder: null, q: '', sort: 'name' };
  if (state.ui.files.folder && !folderById(state.ui.files.folder)) state.ui.files.folder = null;
  return state.ui.files;
}

const sorters = {
  name: (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }),
  newest: (a, b) => (b.added || '').localeCompare(a.added || ''),
  size: (a, b) => b.size - a.size
};

function countIn(folderId) {
  const n = childFolders(folderId).length + filesIn(folderId).length;
  return n === 0 ? 'Empty' : `${n} ${n === 1 ? 'item' : 'items'}`;
}

const folderTile = (f, showPath = false) => `
  <div class="ftile folder">
    <button class="fopen" data-folder="${esc(f.id)}">
      <span class="fthumb">${icon('folder', 34)}</span>
      <span class="fname">${esc(f.name)}</span>
      <span class="fmeta">${showPath ? esc(pathTo(f.parentId).map(x => x.name).join(' / ') || 'My Files') : esc(countIn(f.id))}</span>
    </button>
    <button class="fmenu round-btn" data-menu="folder" data-id="${esc(f.id)}" aria-label="Options for ${esc(f.name)}">\u2026</button>
  </div>`;

const fileTile = (f, showPath = false) => {
  const kind = kindOf(f.mime, f.name);
  const refs = referencesTo(f.id).length;
  return `
  <div class="ftile">
    <button class="fopen" data-file="${esc(f.id)}">
      <span class="fthumb kind-${kind}" data-fthumb="${kind === 'image' ? esc(f.id) : ''}"${thumbs.has(f.id) ? ` style="background-image:url(${thumbs.get(f.id)})"` : ''}>${kind === 'image' ? '' : `${icon(KIND_ICONS[kind], 28)}<small>${esc((f.name.split('.').pop() || '').slice(0, 4).toUpperCase())}</small>`}</span>
      <span class="fname">${esc(f.name)}</span>
      <span class="fmeta">${showPath ? esc(pathTo(f.folderId).map(x => x.name).join(' / ') || 'My Files') + ' \u00B7 ' : ''}${esc(sizeLabel(f.size))}${refs ? ` \u00B7 ${icon('clip', 12)} ${refs}` : ''}</span>
    </button>
    <button class="fmenu round-btn" data-menu="file" data-id="${esc(f.id)}" aria-label="Options for ${esc(f.name)}">\u2026</button>
  </div>`;
};

export function render() {
  const u = ui();
  const crumbs = pathTo(u.folder);
  let content;
  if (u.q.trim()) {
    const r = search(u.q);
    content = r.folders.length || r.files.length
      ? `<div class="fgrid">${r.folders.map(f => folderTile(f, true)).join('')}${r.files.sort(sorters.name).map(f => fileTile(f, true)).join('')}</div>`
      : '<p class="empty">Nothing matches that name.</p>';
  } else {
    const folders = childFolders(u.folder);
    const files = filesIn(u.folder).sort(sorters[u.sort]);
    content = folders.length || files.length
      ? `<div class="fgrid">${folders.map(f => folderTile(f)).join('')}${files.map(f => fileTile(f)).join('')}</div>`
      : `<div class="jempty"><p class="motto">${u.folder ? 'This folder is empty.' : 'Every keepsake, safely in its place.'}</p>
         <p class="soft">Tap Import to add photos, PDFs and documents${u.folder ? ' here' : ''}. They stay on this device.</p></div>`;
  }
  return `
    <section class="files">
      <header class="page-head cal-head">
        <div>
          <p class="eyebrow">Chapter ${roman(sectionIndex('files') + 1)}</p>
          <h1 class="display">My Files</h1>
          <p class="motto">Every keepsake, safely in its place.</p>
        </div>
        <div class="fhead-actions">
          <button class="btn" data-new-folder>${icon('folder', 18)} New Folder</button>
          <label class="btn primary">${icon('upload', 18)} Import<input type="file" multiple class="sr" data-import></label>
        </div>
      </header>

      <div class="ftools">
        <nav class="crumbs" aria-label="Folder path">
          <button data-folder="" ${!u.folder ? 'aria-current="page"' : ''}>My Files</button>
          ${crumbs.map((f, i) => `<span aria-hidden="true">/</span><button data-folder="${esc(f.id)}" ${i === crumbs.length - 1 ? 'aria-current="page"' : ''}>${esc(f.name)}</button>`).join('')}
        </nav>
        <div class="ftools-right">
          <label class="field"><span class="sr">Search files</span><input type="search" id="f-q" value="${esc(u.q)}" placeholder="Search all files"></label>
          <label class="field"><span class="sr">Sort</span><select id="f-sort">
            <option value="name"${u.sort === 'name' ? ' selected' : ''}>By name</option>
            <option value="newest"${u.sort === 'newest' ? ' selected' : ''}>Newest first</option>
            <option value="size"${u.sort === 'size' ? ' selected' : ''}>Largest first</option></select></label>
        </div>
      </div>

      ${content}

      <p class="field-note fstorage" data-storage></p>
    </section>`;
}

function renameSheet(kind, item) {
  openSheet({
    title: 'Rename',
    build(sheet, close) {
      const body = $('.sheet-body', sheet);
      $('.sheet-head-end', sheet).innerHTML = `<button class="text-btn strong" data-act="save">Save</button>`;
      body.innerHTML = `<label class="field"><span>Name</span><input id="rn" type="text" value="${esc(item.name)}" maxlength="120"></label>`;
      const input = $('#rn', body);
      setTimeout(() => {
        const dot = kind === 'file' ? item.name.lastIndexOf('.') : -1;
        input.setSelectionRange(0, dot > 0 ? dot : item.name.length);
      }, 50);
      const save = async () => {
        if (!input.value.trim()) { toast('Please enter a name'); return; }
        await renameItem(kind, item.id, input.value);
        close(); rerender({ keepScroll: true }); toast('Renamed');
      };
      input.addEventListener('keydown', e => { if (e.key === 'Enter') save(); });
      sheet.addEventListener('click', e => { if (e.target.closest('[data-act="save"]')) save(); });
    }
  });
}

function moveSheet(kind, item) {
  const current = kind === 'folder' ? item.parentId || null : item.folderId || null;
  const allowed = new Set(moveTargets(kind, item.id).map(f => f.id));
  const tree = (parentId, depth) => childFolders(parentId).filter(f => allowed.has(f.id)).map(f => `
    <li><button class="move-to" data-to="${esc(f.id)}" style="padding-left:${14 + depth * 22}px" ${f.id === current ? 'disabled' : ''}>${icon('folder', 18)} ${esc(f.name)}${f.id === current ? ' <small>(here now)</small>' : ''}</button></li>
    ${tree(f.id, depth + 1)}`).join('');
  openSheet({
    title: `Move \u201C${item.name}\u201D`,
    build(sheet, close) {
      $('.sheet-body', sheet).innerHTML = `
        <ul class="move-list">
          <li><button class="move-to" data-to="" ${current === null ? 'disabled' : ''}>${icon('home', 18)} My Files${current === null ? ' <small>(here now)</small>' : ''}</button></li>
          ${tree(null, 1)}
        </ul>`;
      sheet.addEventListener('click', async e => {
        const b = e.target.closest('[data-to]');
        if (!b || b.disabled) return;
        await moveItem(kind, item.id, b.dataset.to || null);
        close(); rerender({ keepScroll: true }); toast('Moved');
      });
    }
  });
}

async function confirmDelete(kind, item) {
  const s = deletionSummary(kind, item.id);
  const parts = [];
  if (kind === 'folder') {
    const inside = [];
    if (s.folders > 1) inside.push(`${s.folders - 1} ${s.folders - 1 === 1 ? 'folder' : 'folders'}`);
    if (s.files) inside.push(`${s.files} ${s.files === 1 ? 'file' : 'files'}`);
    parts.push(inside.length ? `Everything inside it (${inside.join(' and ')}) will be deleted too.` : 'The folder is empty.');
  }
  if (s.refs) parts.push(`${s.refs === 1 ? 'One event or journal entry uses' : `${s.refs} events or journal entries use`} ${kind === 'folder' ? 'these files' : 'this file'}; ${s.refs === 1 ? 'it' : 'they'} will lose the attachment.`);
  parts.push('This cannot be undone.');
  const ok = await confirmDialog({ title: `Delete \u201C${item.name}\u201D?`, message: parts.join(' ') });
  if (!ok) return;
  await deleteItem(kind, item.id);
  rerender({ keepScroll: true });
  toast('Deleted');
}

function itemMenu(kind, id) {
  const item = kind === 'folder' ? folderById(id) : library.files.find(f => f.id === id);
  if (!item) return;
  openSheet({
    title: item.name,
    build(sheet, close) {
      $('.sheet-body', sheet).innerHTML = `
        <div class="action-list">
          ${kind === 'file' ? `<button class="btn" data-do="open">${icon('book', 18)} Open</button>
          <button class="btn" data-do="save">${icon('download', 18)} Save a Copy to the Device</button>` : `<button class="btn" data-do="open">${icon('folder', 18)} Open Folder</button>`}
          <button class="btn" data-do="rename">${icon('pencil', 18)} Rename</button>
          <button class="btn" data-do="move">${icon('share', 18)} Move</button>
          <button class="btn danger-outline" data-do="delete">${icon('trash', 18)} Delete</button>
        </div>
        ${kind === 'file' ? `<p class="field-note">${esc(sizeLabel(item.size))} \u00B7 added ${esc(new Date(item.added).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }))}</p>` : ''}`;
      sheet.addEventListener('click', async e => {
        const b = e.target.closest('[data-do]');
        if (!b) return;
        const what = b.dataset.do;
        close();
        if (what === 'open') {
          if (kind === 'folder') { ui().folder = id; ui().q = ''; rerender(); } else openStored(id);
        } else if (what === 'save') {
          const entry = await store.getBlob(id);
          if (!entry) { toast('This file could not be found'); return; }
          const { saveFile } = await import('../backup.js');
          saveFile(new File([entry.blob], item.name, { type: entry.type }));
        } else if (what === 'rename') renameSheet(kind, item);
        else if (what === 'move') moveSheet(kind, item);
        else if (what === 'delete') confirmDelete(kind, item);
      });
    }
  });
}

let searchTimer = null;

export function bind(root) {
  const u = ui();
  root.addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.folder !== undefined) { u.folder = b.dataset.folder || null; u.q = ''; rerender(); }
    else if (b.dataset.file) openStored(b.dataset.file);
    else if (b.dataset.menu) itemMenu(b.dataset.menu, b.dataset.id);
    else if (b.hasAttribute('data-new-folder')) {
      const f = await createFolder('New Folder', u.folder);
      rerender({ keepScroll: true });
      renameSheet('folder', f);
    }
  });
  root.addEventListener('change', async e => {
    const t = e.target;
    if (t.id === 'f-sort') { u.sort = t.value; rerender({ keepScroll: true }); }
    else if (t.matches('[data-import]')) {
      const files = [...t.files];
      t.value = '';
      let ok = 0;
      for (const f of files) {
        try { await importFile(f, u.folder); ok++; } catch (err) { toast(err.message || `${f.name} could not be saved`); }
      }
      rerender({ keepScroll: true });
      if (ok) toast(`${ok} ${ok === 1 ? 'file' : 'files'} imported`);
    }
  });
  const q = root.querySelector('#f-q');
  q?.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      u.q = q.value;
      const pos = q.selectionStart;
      rerender({ keepScroll: true });
      const again = document.querySelector('#f-q');
      if (again) { again.focus({ preventScroll: true }); again.setSelectionRange(pos, pos); }
    }, 250);
  });
  // Image previews, made once per file while the app is open.
  root.querySelectorAll('[data-fthumb]').forEach(async el => {
    const id = el.dataset.fthumb;
    if (!id || thumbs.has(id)) return;
    const entry = await store.getBlob(id);
    if (!entry) return;
    thumbs.set(id, URL.createObjectURL(entry.blob));
    el.style.backgroundImage = `url(${thumbs.get(id)})`;
  });
  // How much space the app uses on this device.
  const s = root.querySelector('[data-storage]');
  if (s && navigator.storage?.estimate) {
    navigator.storage.estimate().then(({ usage, quota }) => {
      if (usage == null) return;
      s.textContent = `${library.files.length} ${library.files.length === 1 ? 'file' : 'files'} \u00B7 Chapters of Mine is using ${sizeLabel(usage)}${quota ? ` of about ${sizeLabel(quota)} available to it` : ''} on this device.`;
    }).catch(() => {});
  }
}
