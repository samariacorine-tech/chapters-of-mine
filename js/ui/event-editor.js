// The event sheet (add, edit, delete, attachments) and the category editor.
import { esc, $, uid, parseLocalDate } from '../util.js';
import { icon } from '../sections.js';
import { render } from '../state.js';
import * as store from '../store.js';
import { cal, KINDS, REPEATS, ALERTS, CATEGORY_COLORS, newEvent, saveEvent, deleteEvent, skipOccurrence, saveCategory, deleteCategory } from '../calendar.js';
import { eventToICS } from '../ics.js';
import { openCalendarFile } from '../backup.js';
import { openSheet, confirmDialog, toast } from './dialogs.js';

const MAX_FILE = 25 * 1024 * 1024;
const sizeLabel = n => n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;

/** Opens an attachment: images and PDFs in a viewer sheet, anything else in a new tab. */
export async function openAttachment(id) {
  const entry = await store.getBlob(id);
  if (!entry) { toast('This file could not be found'); return; }
  const url = URL.createObjectURL(entry.blob);
  if (entry.type.startsWith('image/') || entry.type === 'application/pdf') {
    openSheet({
      title: entry.name, wide: true,
      onClose: () => setTimeout(() => URL.revokeObjectURL(url), 1000),
      build(sheet) {
        $('.sheet-body', sheet).innerHTML = entry.type === 'application/pdf'
          ? `<iframe class="viewer-pdf" src="${url}" title="${esc(entry.name)}"></iframe>`
          : `<img class="viewer-img" src="${url}" alt="${esc(entry.name)}">`;
      }
    });
  } else {
    window.open(url, '_blank');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
}

export function openEventEditor(existing, occurrenceDate, kind = 'appointment') {
  const isNew = !existing;
  let draft = existing ? structuredClone(existing) : newEvent(occurrenceDate || undefined, kind);
  const original = existing ? structuredClone(existing) : null;
  const added = [];          // files added in this sheet, removed again if it is cancelled
  let saved = false;
  const thumbs = new Map();  // attachment id -> object URL for image previews

  openSheet({
    title: isNew ? 'New Event' : 'Event',
    wide: true,
    onClose: async () => {
      thumbs.forEach(u => URL.revokeObjectURL(u));
      if (!saved) for (const id of added) await store.deleteBlob(id).catch(() => {});
    },
    build(sheet, close) {
      const body = $('.sheet-body', sheet);
      $('.sheet-head-end', sheet).innerHTML = `<button class="text-btn strong" data-act="save">${isNew ? 'Add' : 'Save'}</button>`;
      const repeating = () => !!(REPEATS[draft.repeat] || {}).freq;

      const loadThumbs = async () => {
        for (const a of draft.attachments) {
          if (thumbs.has(a.id) || !a.type.startsWith('image/')) continue;
          const entry = await store.getBlob(a.id);
          if (!entry) continue;
          thumbs.set(a.id, URL.createObjectURL(entry.blob));
          const img = body.querySelector(`[data-thumb="${a.id}"]`);
          if (img) img.style.backgroundImage = `url(${thumbs.get(a.id)})`;
        }
      };

      const draw = () => {
        body.innerHTML = `
          <section class="form-group">
            <label class="field"><span>Title</span><input id="ev-title" type="text" value="${esc(draft.title)}" maxlength="120" placeholder="${esc(KINDS[draft.kind].name)}" autocapitalize="sentences"></label>
            <div class="kind-pick" role="radiogroup" aria-label="Kind of event">
              ${Object.entries(KINDS).map(([k, v]) => `
                <button role="radio" aria-checked="${draft.kind === k}" data-kind="${k}">${icon(v.icon, 18)}<span>${v.name}</span></button>`).join('')}
            </div>
          </section>

          <section class="form-group">
            <h3>When</h3>
            <div class="field-row">
              <label class="field"><span>Date</span><input id="ev-date" type="date" value="${esc(draft.date)}" required></label>
              <label class="switch-row field-switch"><span>All day</span><input id="ev-allday" type="checkbox" class="switch"${draft.allDay ? ' checked' : ''}></label>
            </div>
            ${draft.allDay ? '' : `
            <div class="field-row">
              <label class="field"><span>Starts</span><input id="ev-start" type="time" value="${esc(draft.start)}"></label>
              <label class="field"><span>Ends</span><input id="ev-end" type="time" value="${esc(draft.end)}"></label>
            </div>`}
            <div class="field-row">
              <label class="field"><span>Repeat</span>
                <select id="ev-repeat">${Object.entries(REPEATS).map(([k, v]) => `<option value="${k}"${draft.repeat === k ? ' selected' : ''}>${esc(v.name)}</option>`).join('')}</select>
              </label>
              ${repeating() ? `<label class="field"><span>Last date (optional)</span><input id="ev-until" type="date" value="${esc(draft.until || '')}" min="${esc(draft.date)}"></label>` : ''}
            </div>
            <label class="field"><span>Alert</span>
              <select id="ev-alert">${Object.entries(ALERTS).map(([k, v]) => `<option value="${k}"${draft.alert === k ? ' selected' : ''}>${esc(v.name)}</option>`).join('')}</select>
            </label>
            ${draft.allDay && draft.alert !== 'none' ? '<p class="field-note">All-day alerts are counted from 9:00 AM.</p>' : ''}
          </section>

          <section class="form-group">
            <h3>Category</h3>
            <div class="cat-pick" role="radiogroup" aria-label="Category">
              ${cal.categories.map(c => `
                <button class="cat-chip" role="radio" aria-checked="${draft.categoryId === c.id}" data-cat="${esc(c.id)}" style="--ev:${esc(c.color)}"><i></i>${esc(c.name)}</button>`).join('')}
              <button class="cat-chip" role="radio" aria-checked="${!draft.categoryId}" data-cat="" style="--ev:#9A8B7A"><i></i>None</button>
            </div>
          </section>

          <section class="form-group">
            <h3>Details</h3>
            <label class="field"><span>Location</span><input id="ev-location" type="text" value="${esc(draft.location)}" maxlength="160" placeholder="Optional"></label>
            <label class="field"><span>Notes</span><textarea id="ev-notes" rows="4" placeholder="Optional">${esc(draft.notes)}</textarea></label>
          </section>

          <section class="form-group">
            <h3>Attachments</h3>
            ${draft.attachments.length ? `<ul class="attach-list">
              ${draft.attachments.map(a => `
                <li>
                  <button class="attach-open" data-open="${esc(a.id)}">
                    <span class="attach-thumb" data-thumb="${esc(a.id)}"${thumbs.has(a.id) ? ` style="background-image:url(${thumbs.get(a.id)})"` : ''}>${a.type.startsWith('image/') ? '' : icon('clip', 20)}</span>
                    <span class="attach-text"><strong>${esc(a.name)}</strong><small>${esc(sizeLabel(a.size))}</small></span>
                  </button>
                  <button class="round-btn" data-remove="${esc(a.id)}" aria-label="Remove ${esc(a.name)}">${icon('close', 16)}</button>
                </li>`).join('')}
            </ul>` : ''}
            <label class="btn attach-add">${icon('plus', 16)} Add Photo or File
              <input id="ev-files" type="file" multiple accept="image/*,application/pdf,.doc,.docx,.txt,.rtf,.pages,.heic" class="sr">
            </label>
          </section>

          ${repeating() ? '<p class="field-note">Changes apply to every date in this repeating event.</p>' : ''}

          ${isNew ? '' : `
          <section class="form-group event-actions">
            <button class="btn" data-act="ics">${icon('calendar', 18)} Add to Calendar App</button>
            <p class="field-note">Adds this event to your device's Calendar app, which can alert you even when Chapters of Mine is closed.</p>
            ${repeating() && occurrenceDate ? `<button class="btn danger-outline" data-act="skip">${icon('trash', 18)} Delete Only ${esc(parseLocalDate(occurrenceDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }))}</button>` : ''}
            <button class="btn danger-outline" data-act="delete">${icon('trash', 18)} Delete ${repeating() ? 'Every Date' : 'Event'}</button>
          </section>`}`;
        loadThumbs();
      };

      body.addEventListener('input', e => {
        const t = e.target;
        if (t.id === 'ev-title') draft.title = t.value;
        else if (t.id === 'ev-location') draft.location = t.value;
        else if (t.id === 'ev-notes') draft.notes = t.value;
        else if (t.id === 'ev-start') {
          // Keep the same length when the start moves.
          const toMin = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
          const len = Math.max(15, toMin(draft.end) - toMin(draft.start));
          draft.start = t.value || draft.start;
          const endMin = Math.min(23 * 60 + 59, toMin(draft.start) + len);
          draft.end = `${String(Math.floor(endMin / 60)).padStart(2, '0')}:${String(endMin % 60).padStart(2, '0')}`;
          const endEl = $('#ev-end', body); if (endEl) endEl.value = draft.end;
        } else if (t.id === 'ev-end') draft.end = t.value || draft.end;
      });

      body.addEventListener('change', async e => {
        const t = e.target;
        if (t.id === 'ev-date' && t.value) { draft.date = t.value; if (draft.until && draft.until < draft.date) draft.until = null; }
        else if (t.id === 'ev-allday') { draft.allDay = t.checked; draw(); }
        else if (t.id === 'ev-repeat') { draft.repeat = t.value; if (!repeating()) draft.until = null; draw(); }
        else if (t.id === 'ev-until') draft.until = t.value || null;
        else if (t.id === 'ev-alert') { draft.alert = t.value; draw(); }
        else if (t.id === 'ev-files') {
          const files = [...t.files];
          t.value = '';
          for (const f of files) {
            if (f.size > MAX_FILE) { toast(`${f.name} is over 25 MB`); continue; }
            try {
              const info = await store.putBlob(uid(), f);
              added.push(info.id);
              draft.attachments.push(info);
            } catch (err) {
              toast('This file could not be saved on this device');
              console.warn(err);
            }
          }
          draw();
        }
      });

      sheet.addEventListener('click', async e => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.kind) {
          const wasSpecial = ['birthday', 'anniversary'].includes(draft.kind);
          draft.kind = b.dataset.kind;
          const special = ['birthday', 'anniversary'].includes(draft.kind);
          if (special && !wasSpecial && isNew) {
            draft.allDay = true; draft.repeat = 'yearly'; draft.alert = '1440';
            draft.categoryId = cal.categories.find(c => c.name === 'Special Dates')?.id || draft.categoryId;
          } else if (!special && wasSpecial && isNew) {
            draft.repeat = 'none'; draft.allDay = draft.kind !== 'appointment'; draft.alert = 'none';
          } else if (isNew) draft.allDay = draft.kind !== 'appointment';
          draw();
        } else if (b.dataset.cat !== undefined) {
          draft.categoryId = b.dataset.cat || null;
          sheet.querySelectorAll('[data-cat]').forEach(x => x.setAttribute('aria-checked', String(x === b)));
        } else if (b.dataset.open) {
          openAttachment(b.dataset.open);
        } else if (b.dataset.remove) {
          const a = draft.attachments.find(x => x.id === b.dataset.remove);
          const ok = await confirmDialog({ title: 'Remove this attachment?', message: `\u201C${a?.name || 'This file'}\u201D will be removed from this event when you save.`, confirm: 'Remove' });
          if (ok) { draft.attachments = draft.attachments.filter(x => x.id !== b.dataset.remove); draw(); }
        } else if (b.dataset.act === 'save') {
          if (!draft.date) { toast('Please choose a date'); return; }
          if (!draft.title.trim()) draft.title = KINDS[draft.kind].name;
          // Files removed in this sheet are deleted for good once the change is saved.
          const keep = new Set(draft.attachments.map(a => a.id));
          try {
            await saveEvent(draft);
            saved = true;
            for (const a of original?.attachments || []) if (!keep.has(a.id)) await store.deleteBlob(a.id).catch(() => {});
            for (const id of added) if (!keep.has(id)) await store.deleteBlob(id).catch(() => {});
          } catch (err) {
            console.warn(err);
            toast('This event could not be saved. Please try again.');
            return;
          }
          close(); render({ keepScroll: true });
          toast(isNew ? 'Event added' : 'Event saved');
        } else if (b.dataset.act === 'ics') {
          openCalendarFile(eventToICS(original), `${(original.title || 'Event').replace(/[^\w\- ]+/g, '').trim() || 'Event'}.ics`);
        } else if (b.dataset.act === 'skip') {
          const ok = await confirmDialog({ title: 'Delete this date only?', message: 'Only this date is removed. The other dates of this repeating event stay.' });
          if (ok) { await skipOccurrence(original.id, occurrenceDate); saved = true; close(); render({ keepScroll: true }); toast('Date deleted'); }
        } else if (b.dataset.act === 'delete') {
          const ok = await confirmDialog({
            title: repeating() ? 'Delete every date of this event?' : 'Delete this event?',
            message: `\u201C${original.title || 'This event'}\u201D${original.attachments.length ? ' and its attachments' : ''} will be removed. This cannot be undone.`
          });
          if (ok) { await deleteEvent(original.id); saved = true; close(); render({ keepScroll: true }); toast('Event deleted'); }
        }
      });

      draw();
    }
  });
}

export function openCategoryEditor() {
  openSheet({
    title: 'Categories',
    build(sheet, close) {
      const body = $('.sheet-body', sheet);
      $('.sheet-head-end', sheet).innerHTML = `<button class="text-btn strong" data-act="done">Done</button>`;
      const draw = () => {
        body.innerHTML = `
          <ul class="cat-list">
            ${cal.categories.map(c => `
              <li style="--ev:${esc(c.color)}">
                <input type="color" value="${esc(c.color)}" data-color="${esc(c.id)}" aria-label="Color for ${esc(c.name)}">
                <input type="text" value="${esc(c.name)}" data-name="${esc(c.id)}" maxlength="40" aria-label="Category name">
                <span class="cat-count">${cal.events.filter(e => e.categoryId === c.id).length}</span>
                <button class="round-btn" data-del="${esc(c.id)}" aria-label="Delete ${esc(c.name)}">${icon('trash', 16)}</button>
              </li>`).join('')}
          </ul>
          <button class="btn" data-act="add">${icon('plus', 16)} Add Category</button>
          <p class="field-note">The number shows how many events use each category. Deleting a category keeps its events.</p>`;
      };
      body.addEventListener('change', async e => {
        const t = e.target;
        const c = cal.categories.find(x => x.id === (t.dataset.color || t.dataset.name));
        if (!c) return;
        if (t.dataset.color) await saveCategory({ ...c, color: t.value });
        else await saveCategory({ ...c, name: t.value });
        draw();
      });
      sheet.addEventListener('click', async e => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.act === 'done') { close(); render({ keepScroll: true }); }
        else if (b.dataset.act === 'add') {
          await saveCategory({ id: uid(), name: 'New Category', color: CATEGORY_COLORS[cal.categories.length % CATEGORY_COLORS.length] });
          draw();
          const inputs = body.querySelectorAll('[data-name]');
          inputs[inputs.length - 1]?.select();
        } else if (b.dataset.del) {
          const c = cal.categories.find(x => x.id === b.dataset.del);
          const n = cal.events.filter(x => x.categoryId === c.id).length;
          const ok = await confirmDialog({ title: `Delete \u201C${c.name}\u201D?`, message: n ? `Its ${n} ${n === 1 ? 'event stays' : 'events stay'} in your calendar without a category.` : 'No events use this category.' });
          if (ok) { await deleteCategory(c.id); draw(); }
        }
      });
      draw();
    },
    onClose: () => render({ keepScroll: true })
  });
}
