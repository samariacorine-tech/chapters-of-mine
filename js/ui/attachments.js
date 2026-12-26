// Attachments shared by events and journal entries: add from the device or from My Files,
// preview, remove. Also the file viewer used across the app.
import { esc, $, uid } from '../util.js';
import { icon } from '../sections.js';
import * as store from '../store.js';
import { library, asAttachment, pathTo, sizeLabel, kindOf } from '../files.js';
import { openSheet, confirmDialog, toast } from './dialogs.js';

const MAX_FILE = 50 * 1024 * 1024;

/** Opens a stored file: images, PDFs, text, audio and video in a viewer sheet, anything else in a new tab. */
export async function openStored(id) {
  const entry = await store.getBlob(id);
  if (!entry) { toast('This file could not be found'); return; }
  const kind = kindOf(entry.type, entry.name);
  const url = URL.createObjectURL(entry.blob);
  if (kind === 'other') {
    window.open(url, '_blank');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return;
  }
  const text = kind === 'text' ? await entry.blob.text() : '';
  openSheet({
    title: entry.name, wide: true,
    onClose: () => setTimeout(() => URL.revokeObjectURL(url), 1000),
    build(sheet) {
      $('.sheet-head-end', sheet).innerHTML = `<a class="text-btn strong" href="${url}" download="${esc(entry.name)}">Save</a>`;
      $('.sheet-body', sheet).innerHTML = {
        image: `<img class="viewer-img" src="${url}" alt="${esc(entry.name)}">`,
        pdf: `<iframe class="viewer-pdf" src="${url}" title="${esc(entry.name)}"></iframe>`,
        text: `<pre class="viewer-text">${esc(text)}</pre>`,
        video: `<video class="viewer-img" src="${url}" controls playsinline></video>`,
        audio: `<audio src="${url}" controls></audio>`
      }[kind] + `<p class="field-note">${esc(sizeLabel(entry.size))}</p>`;
    }
  });
}

/** A picker for files already in My Files. Resolves with the chosen file records. */
export function pickFromLibrary(exclude = new Set()) {
  return new Promise(resolve => {
    const chosen = new Set();
    let result = [];
    openSheet({
      title: 'From My Files',
      onClose: () => resolve(result),
      build(sheet, close) {
        const body = $('.sheet-body', sheet);
        $('.sheet-head-end', sheet).innerHTML = `<button class="text-btn strong" data-pick="done">Attach</button>`;
        const files = library.files.filter(f => !exclude.has(f.id));
        const where = f => pathTo(f.folderId).map(x => x.name).join(' / ') || 'My Files';
        const draw = (q = '') => {
          const list = files.filter(f => f.name.toLowerCase().includes(q.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name));
          body.querySelector('.pick-list').innerHTML = list.length ? list.map(f => `
            <li><button class="pick-item" data-file="${esc(f.id)}" role="checkbox" aria-checked="${chosen.has(f.id)}">
              <span class="pick-box">${chosen.has(f.id) ? icon('check', 14) : ''}</span>
              <span class="attach-text"><strong>${esc(f.name)}</strong><small>${esc(where(f))} \u00B7 ${esc(sizeLabel(f.size))}</small></span>
            </button></li>`).join('') : `<li class="empty">${files.length ? 'No files match.' : 'My Files is empty. Import files there first.'}</li>`;
        };
        body.innerHTML = `
          <label class="field"><span class="sr">Search files</span><input type="search" id="pick-q" placeholder="Search My Files"></label>
          <ul class="pick-list"></ul>`;
        draw();
        $('#pick-q', body).addEventListener('input', e => draw(e.target.value));
        sheet.addEventListener('click', e => {
          const b = e.target.closest('button');
          if (!b) return;
          if (b.dataset.file) {
            if (chosen.has(b.dataset.file)) chosen.delete(b.dataset.file); else chosen.add(b.dataset.file);
            draw($('#pick-q', body).value);
          } else if (b.dataset.pick === 'done') {
            result = files.filter(f => chosen.has(f.id));
            close();
          }
        });
      }
    });
  });
}

/**
 * Editable attachment list for a sheet. Files added from the device are stored at once and
 * removed again if the sheet is cancelled; removed ones are deleted only when saved.
 */
export function attachmentEditor(initial) {
  const original = initial.map(a => ({ ...a }));
  const state = { list: initial.map(a => ({ ...a })), added: [], thumbs: new Map() };

  async function loadThumbs(root) {
    for (const a of state.list) {
      if (state.thumbs.has(a.id) || !(a.type || '').startsWith('image/')) continue;
      const entry = await store.getBlob(a.id);
      if (!entry) continue;
      state.thumbs.set(a.id, URL.createObjectURL(entry.blob));
      const el = root.querySelector(`[data-thumb="${a.id}"]`);
      if (el) el.style.backgroundImage = `url(${state.thumbs.get(a.id)})`;
    }
  }

  return {
    get list() { return state.list; },
    html() {
      return `
        ${state.list.length ? `<ul class="attach-list">
          ${state.list.map(a => `
            <li>
              <button class="attach-open" data-att-open="${esc(a.id)}">
                <span class="attach-thumb" data-thumb="${esc(a.id)}"${state.thumbs.has(a.id) ? ` style="background-image:url(${state.thumbs.get(a.id)})"` : ''}>${(a.type || '').startsWith('image/') ? '' : icon('clip', 20)}</span>
                <span class="attach-text"><strong>${esc(a.name)}</strong><small>${esc(sizeLabel(a.size || 0))}${a.fromFiles ? ' \u00B7 in My Files' : ''}</small></span>
              </button>
              <button class="round-btn" data-att-remove="${esc(a.id)}" aria-label="Remove ${esc(a.name)}">${icon('close', 16)}</button>
            </li>`).join('')}
        </ul>` : ''}
        <div class="attach-actions">
          <label class="btn attach-add">${icon('plus', 16)} Photo or File
            <input type="file" multiple class="sr" data-att-input accept="image/*,video/*,audio/*,application/pdf,.doc,.docx,.txt,.rtf,.pages,.heic,.csv,.md">
          </label>
          ${library.files.length ? `<button class="btn" data-att-library>${icon('folder', 16)} From My Files</button>` : ''}
        </div>`;
    },
    afterDraw(root) { loadThumbs(root); },

    /** Handles a change event; returns true when the list changed. */
    async change(e) {
      if (!e.target.matches('[data-att-input]')) return false;
      const files = [...e.target.files];
      e.target.value = '';
      for (const f of files) {
        if (f.size > MAX_FILE) { toast(`${f.name} is over 50 MB`); continue; }
        try {
          const info = await store.putBlob(uid(), f);
          state.added.push(info.id);
          state.list.push(info);
        } catch (err) {
          console.warn(err);
          toast('This file could not be saved on this device');
        }
      }
      return true;
    },

    /** Handles a click; returns true when the list changed, or 'handled'. */
    async click(e) {
      const b = e.target.closest('button');
      if (!b) return false;
      if (b.dataset.attOpen) { openStored(b.dataset.attOpen); return 'handled'; }
      if (b.hasAttribute('data-att-library')) {
        const picked = await pickFromLibrary(new Set(state.list.map(a => a.id)));
        for (const f of picked) state.list.push(asAttachment(f));
        return picked.length > 0;
      }
      if (b.dataset.attRemove) {
        const a = state.list.find(x => x.id === b.dataset.attRemove);
        const ok = await confirmDialog({
          title: 'Remove this attachment?',
          message: a?.fromFiles ? `\u201C${a.name}\u201D stays in My Files.` : `\u201C${a?.name || 'This file'}\u201D will be deleted when you save.`,
          confirm: 'Remove'
        });
        if (!ok) return 'handled';
        state.list = state.list.filter(x => x.id !== b.dataset.attRemove);
        return true;
      }
      return false;
    },

    /** After a successful save: delete files that were removed (never ones owned by My Files). */
    async commit() {
      const keep = new Set(state.list.map(a => a.id));
      for (const a of original) if (!keep.has(a.id) && !a.fromFiles) await store.deleteBlob(a.id).catch(() => {});
      for (const id of state.added) if (!keep.has(id)) await store.deleteBlob(id).catch(() => {});
      state.added = [];
    },

    /** When the sheet closes: free previews, and drop new files if nothing was saved. */
    async dispose(saved) {
      state.thumbs.forEach(u => URL.revokeObjectURL(u));
      if (!saved) for (const id of state.added) await store.deleteBlob(id).catch(() => {});
    }
  };
}
