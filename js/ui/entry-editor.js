// A journal entry, written on a notebook page.
import { esc, $, parseLocalDate } from '../util.js';
import { icon } from '../sections.js';
import { render } from '../state.js';
import { KINDS, MOODS, PAGE_STYLES, newEntry, changeKind, saveEntry, deleteEntry, entryTitle } from '../journal.js';
import { printEntries } from '../print.js';
import { attachmentEditor } from './attachments.js';
import { openSheet, confirmDialog, toast } from './dialogs.js';

const grow = el => { el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 2}px`; };

export function openEntryEditor(existing, { kind = 'diary', date } = {}) {
  const isNew = !existing;
  let draft = existing ? structuredClone(existing) : newEntry(kind, date);
  const original = existing ? JSON.stringify(existing) : null;
  const att = attachmentEditor(draft.attachments);
  let saved = false;

  const changed = () => {
    const now = JSON.stringify({ ...draft, attachments: att.list });
    return isNew ? (draft.title.trim() || draft.sections.some(s => s.text.trim()) || att.list.length > 0) : now !== original;
  };

  openSheet({
    title: isNew ? 'New Page' : 'Journal Entry',
    wide: true,
    onClose: () => att.dispose(saved),
    beforeClose: async () => saved || !changed() || confirmDialog({ title: 'Discard this page?', message: 'What you wrote since the last save will be lost.', confirm: 'Discard' }),
    build(sheet, close) {
      sheet.classList.add('entry-sheet');
      const body = $('.sheet-body', sheet);
      $('.sheet-head-end', sheet).innerHTML = `<button class="text-btn strong" data-act="save">Save</button>`;

      const draw = () => {
        body.innerHTML = `
          <div class="notebook style-${esc(draft.pageStyle)}">
            <div class="nb-top">
              <label class="nb-date"><span class="sr">Date</span><input id="je-date" type="date" value="${esc(draft.date)}"></label>
              <button class="nb-fav" data-act="fav" aria-pressed="${draft.favorite}" aria-label="${draft.favorite ? 'Remove from favorites' : 'Add to favorites'}">${draft.favorite ? '\u2605' : '\u2606'}</button>
            </div>
            <label><span class="sr">Title</span><input id="je-title" class="nb-title" type="text" value="${esc(draft.title)}" maxlength="140" placeholder="${esc(KINDS[draft.kind].name)}" autocapitalize="sentences"></label>
            <div class="nb-moods" role="radiogroup" aria-label="Mood">
              ${Object.entries(MOODS).map(([k, m]) => `<button role="radio" aria-checked="${draft.mood === k}" data-mood="${k}" title="${esc(m.name)}"><span aria-hidden="true">${m.face}</span><small>${esc(m.name)}</small></button>`).join('')}
            </div>
            ${draft.sections.map((s, i) => `
              <div class="nb-section">
                ${s.prompt ? `<p class="nb-prompt">${esc(s.prompt)}</p>` : ''}
                <label><span class="sr">${esc(s.prompt || 'Your writing')}</span>
                  <textarea class="nb-text" data-sec="${i}" rows="${s.prompt ? 3 : 10}" placeholder="${s.prompt ? '' : 'Start writing\u2026'}">${esc(s.text)}</textarea>
                </label>
              </div>`).join('')}
          </div>

          <section class="form-group">
            <h3>Kind of page</h3>
            <div class="kind-pick journal-kinds" role="radiogroup" aria-label="Kind of page">
              ${Object.entries(KINDS).map(([k, v]) => `<button role="radio" aria-checked="${draft.kind === k}" data-kind="${k}">${icon(v.icon, 18)}<span>${esc(v.name)}</span></button>`).join('')}
            </div>
            <div class="set-row"><span>Paper</span>
              <div class="segmented" role="radiogroup" aria-label="Paper style">
                ${Object.entries(PAGE_STYLES).map(([k, v]) => `<button role="radio" aria-checked="${draft.pageStyle === k}" data-style="${k}">${v}</button>`).join('')}
              </div>
            </div>
          </section>

          <section class="form-group">
            <h3>Photos and Files</h3>
            ${att.html()}
          </section>

          ${isNew ? '' : `
          <section class="form-group event-actions">
            <button class="btn" data-act="print">${icon('download', 18)} Print or Save as PDF</button>
            <button class="btn danger-outline" data-act="delete">${icon('trash', 18)} Delete Entry</button>
          </section>`}`;
        body.querySelectorAll('.nb-text').forEach(grow);
        att.afterDraw(body);
      };

      body.addEventListener('input', e => {
        const t = e.target;
        if (t.id === 'je-title') draft.title = t.value;
        else if (t.dataset.sec) { draft.sections[Number(t.dataset.sec)].text = t.value; grow(t); }
      });
      body.addEventListener('change', async e => {
        const t = e.target;
        if (t.id === 'je-date' && t.value) draft.date = t.value;
        else if (await att.change(e)) draw();
      });

      sheet.addEventListener('click', async e => {
        const b = e.target.closest('button');
        if (!b) return;
        const r = await att.click(e);
        if (r === true) { draw(); return; }
        if (r) return;
        if (b.dataset.mood) {
          draft.mood = draft.mood === b.dataset.mood ? null : b.dataset.mood;
          body.querySelectorAll('[data-mood]').forEach(x => x.setAttribute('aria-checked', String(x.dataset.mood === draft.mood)));
        } else if (b.dataset.kind) {
          draft = changeKind(draft, b.dataset.kind);
          draw();
        } else if (b.dataset.style) {
          draft.pageStyle = b.dataset.style;
          draw();
        } else if (b.dataset.act === 'fav') {
          draft.favorite = !draft.favorite;
          b.textContent = draft.favorite ? '\u2605' : '\u2606';
          b.setAttribute('aria-pressed', String(draft.favorite));
        } else if (b.dataset.act === 'save') {
          if (!draft.date) { toast('Please choose a date'); return; }
          draft.attachments = att.list;
          try {
            await saveEntry(draft);
            saved = true;
            await att.commit();
          } catch (err) {
            console.warn(err);
            toast('This page could not be saved. Please try again.');
            return;
          }
          close(); render({ keepScroll: true });
          toast(isNew ? 'Page saved to your journal' : 'Entry saved');
        } else if (b.dataset.act === 'print') {
          printEntries([{ ...draft, attachments: att.list }]);
        } else if (b.dataset.act === 'delete') {
          const ok = await confirmDialog({
            title: 'Delete this entry?',
            message: `\u201C${entryTitle(existing)}\u201D from ${parseLocalDate(existing.date).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })} will be removed. This cannot be undone.`
          });
          if (ok) { await deleteEntry(existing.id); saved = true; close(); render({ keepScroll: true }); toast('Entry deleted'); }
        }
      });

      draw();
    }
  });
}
