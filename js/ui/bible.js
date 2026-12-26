// Bible Study: the study library, each study's notebook, scripture highlights and the prayer journal.
import { esc, roman, $, localISODate, parseLocalDate, uid } from '../util.js';
import { sectionIndex, icon } from '../sections.js';
import { state, render as rerender } from '../state.js';
import { featured, reference, blankStudy, dayNumber, isComplete, totalDays, DURATIONS } from '../featured.js';
import { ARTWORKS, artworkBackground } from '../textures.js';
import { prayers, PRAYER_KINDS, newPrayer, savePrayer, deletePrayer, prayerTitle, queryPrayers, openCount, answeredCount } from '../prayer.js';
import { studyCard, openStudyEditor } from './featured-ui.js';
import { openSheet, confirmDialog, toast } from './dialogs.js';
import { printStudy } from '../print.js';

const TABS = { studies: 'Studies', prayer: 'Prayer Journal', highlights: 'Highlights' };
export const HIGHLIGHT_COLORS = {
  gold: { name: 'Gold', color: '#C9A24B' },
  rose: { name: 'Rose', color: '#C77B8B' },
  sage: { name: 'Sage', color: '#7FA07A' },
  sky: { name: 'Sky', color: '#6E9CC2' },
  lavender: { name: 'Lavender', color: '#9A86C2' }
};
const PAGES = [
  ['notes', 'Study notes', 'What the passage says: context, key words, cross references.'],
  ['reflections', 'Personal reflections', 'What is God showing you through this passage?'],
  ['lessons', 'Lessons learned', 'What will you carry with you or live out this week?'],
  ['prayer', 'Prayer', 'A prayer in response to this study.']
];

const fmt = (iso, o = { month: 'short', day: 'numeric', year: 'numeric' }) => parseLocalDate(iso).toLocaleDateString(undefined, o);
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

function ui() {
  if (!state.ui.bible) state.ui.bible = { tab: 'studies', filter: 'open', text: '', hlText: '', hlColor: '' };
  return state.ui.bible;
}

function status(s) {
  if (featured.isFeatured(s.id)) {
    const d = dayNumber(s);
    return d ? `Featured on Home \u00B7 day ${d} of ${totalDays(s)}` : isComplete(s) ? 'Featured on Home \u00B7 period complete' : 'Featured on Home';
  }
  return `${DURATIONS[s.duration]?.name || 'Weekly'} study \u00B7 ${fmt(s.startDate)}`;
}

function studyTile(s) {
  const art = ARTWORKS[s.artwork] || ARTWORKS.cheetahLeather;
  const count = s.highlights.length + s.entries.length + PAGES.filter(([k]) => (s[k] || '').trim()).length;
  return `
    <button class="study-tile${featured.isFeatured(s.id) ? ' is-featured' : ''}" data-study="${esc(s.id)}" style="--study-accent:${s.useThemeColors ? 'var(--accent)' : esc(s.tint)}">
      <span class="tile-cover art-${art.light ? 'light' : 'dark'}" style="background:${artworkBackground(s.artwork, state.prefs.patternStrength)}">
        <span class="tile-title">${esc(s.title || 'Untitled study')}</span>
        <span class="tile-ref">${esc(reference(s))}</span>
        ${featured.isFeatured(s.id) ? '<span class="tile-badge">On Home</span>' : ''}
      </span>
      <span class="tile-meta"><small>${esc(status(s))}</small><small>${count ? plural(count, 'note') : 'No notes yet'}</small></span>
    </button>`;
}

function studiesTab() {
  const all = featured.all();
  return `
    <div class="fit-actions"><button class="btn primary" data-new-study>${icon('plus', 16)} New Study</button></div>
    <div class="study-grid">${all.map(studyTile).join('')}</div>
    <p class="field-note">Featuring a different study on Home never deletes the others. They all stay here.</p>`;
}

function prayerRow(p) {
  const k = PRAYER_KINDS[p.kind];
  return `
    <button class="prayer-row kind-${p.kind}${p.answered ? ' answered' : ''}" data-prayer="${esc(p.id)}">
      <span class="prayer-dot">${p.answered ? icon('check', 14) : ''}</span>
      <span class="prayer-text">
        <strong>${esc(prayerTitle(p))}</strong>
        <small>${esc(k.short)}${p.forWhom ? ` for ${esc(p.forWhom)}` : ''} \u00B7 ${esc(fmt(p.date))}${p.answered ? ` \u00B7 answered ${esc(fmt(p.answeredOn))}` : ''}</small>
        ${p.answered && p.answer ? `<em>${esc(p.answer)}</em>` : ''}
      </span>
      ${icon('next', 18)}
    </button>`;
}

function prayerTab() {
  const u = ui();
  const list = queryPrayers({ filter: u.filter, text: u.text });
  const filters = { open: `Open requests (${openCount()})`, answered: `Answered (${answeredCount()})`, prayers: 'Prayers and thanks', all: 'All' };
  const empty = { open: 'No open prayer requests.', answered: 'Answered prayers will gather here, a record of His faithfulness.', prayers: 'Written prayers and thanksgiving will appear here.', all: 'Your prayer journal is empty.' };
  return `
    <div class="prayer-actions">
      <button class="btn primary" data-new-prayer="request">${icon('plus', 16)} Prayer Request</button>
      <button class="btn" data-new-prayer="prayer">${icon('pencil', 16)} Write a Prayer</button>
      <button class="btn" data-new-prayer="thanks">${icon('heart', 16)} Thanksgiving</button>
    </div>
    <div class="jtools">
      <div class="segmented" role="radiogroup" aria-label="Show">
        ${Object.entries(filters).map(([k, v]) => `<button role="radio" aria-checked="${u.filter === k}" data-pfilter="${k}">${esc(v)}</button>`).join('')}
      </div>
      <label class="field jsearch"><span class="sr">Search prayers</span><input type="search" id="pr-q" value="${esc(u.text)}" placeholder="Search prayers"></label>
    </div>
    ${list.length ? `<div class="prayer-list">${list.map(prayerRow).join('')}</div>` : `<div class="jempty"><p class="motto">${esc(empty[u.filter])}</p></div>`}`;
}

function highlightsTab() {
  const u = ui();
  const q = u.hlText.trim().toLowerCase();
  const items = featured.all().flatMap(s => s.highlights.map(h => ({ h, s })))
    .filter(({ h }) => (!u.hlColor || h.color === u.hlColor) && (!q || [h.ref, h.text, h.note].some(v => (v || '').toLowerCase().includes(q))))
    .sort((a, b) => (b.h.added || '').localeCompare(a.h.added || ''));
  return `
    <div class="jtools">
      <div class="hl-filter" role="radiogroup" aria-label="Color">
        <button class="hl-chip${u.hlColor ? '' : ' on'}" role="radio" aria-checked="${!u.hlColor}" data-hlcolor="">All</button>
        ${Object.entries(HIGHLIGHT_COLORS).map(([k, c]) => `<button class="hl-chip${u.hlColor === k ? ' on' : ''}" role="radio" aria-checked="${u.hlColor === k}" data-hlcolor="${k}" style="--hl:${c.color}"><i></i>${c.name}</button>`).join('')}
      </div>
      <label class="field jsearch"><span class="sr">Search highlights</span><input type="search" id="hl-q" value="${esc(u.hlText)}" placeholder="Search verses and notes"></label>
    </div>
    ${items.length ? `<div class="hl-list">${items.map(({ h, s }) => highlightCard(h, s, true)).join('')}</div>`
      : `<div class="jempty"><p class="motto">Verses you highlight in your studies gather here.</p><p class="soft">Open a study and tap Add Highlight.</p></div>`}`;
}

function highlightCard(h, s, linkStudy = false) {
  const c = HIGHLIGHT_COLORS[h.color] || HIGHLIGHT_COLORS.gold;
  return `
    <article class="hl-card" style="--hl:${c.color}">
      <button class="hl-open" ${linkStudy ? `data-study="${esc(s.id)}"` : `data-edit-hl="${esc(h.id)}"`}>
        <span class="hl-ref">${esc(h.ref)}</span>
        ${h.text ? `<span class="hl-text">&ldquo;${esc(h.text)}&rdquo;</span>` : ''}
        ${h.note ? `<span class="hl-note">${esc(h.note)}</span>` : ''}
        ${linkStudy ? `<small class="soft">From ${esc(s.title || 'a study')}</small>` : ''}
      </button>
    </article>`;
}

export function render() {
  const u = ui();
  const body = { studies: studiesTab, prayer: prayerTab, highlights: highlightsTab }[u.tab]();
  return `
    <section class="bible">
      <header class="page-head">
        <p class="eyebrow">Chapter ${roman(sectionIndex('bible') + 1)}</p>
        <h1 class="display">Bible Study</h1>
        <p class="motto">Thy word is a lamp unto my feet. (Psalm 119:105)</p>
      </header>
      <div class="bible-feature">
        ${studyCard(featured.current)}
        <div class="feature-actions">
          <button class="btn primary" data-study="${esc(featured.current.id)}">${icon('book', 16)} Open Study Notebook</button>
        </div>
      </div>
      <div class="segmented fit-tabs" role="tablist" aria-label="Bible Study">
        ${Object.entries(TABS).map(([k, v]) => `<button role="tab" aria-selected="${u.tab === k}" aria-checked="${u.tab === k}" data-btab="${k}">${v}</button>`).join('')}
      </div>
      ${body}
    </section>`;
}

let timer = null;
const searchBox = (root, id, key) => {
  const q = root.querySelector('#' + id);
  q?.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      ui()[key] = q.value;
      const pos = q.selectionStart;
      rerender({ keepScroll: true });
      const again = document.querySelector('#' + id);
      if (again) { again.focus({ preventScroll: true }); again.setSelectionRange(pos, pos); }
    }, 250);
  });
};

export function bind(root) {
  const u = ui();
  root.querySelector('[data-action="edit-study"]')?.addEventListener('click', e => { e.stopPropagation(); openStudyEditor(); });
  root.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || b.dataset.action === 'edit-study') return;
    const d = b.dataset;
    if (d.btab) { u.tab = d.btab; rerender({ keepScroll: false }); }
    else if (d.study) openNotebook(d.study);
    else if (d.newStudy !== undefined) openStudyEditor({ isNew: true, study: blankStudy(), onSaved: s => openNotebook(s.id) });
    else if (d.newPrayer) openPrayerEditor(null, { kind: d.newPrayer });
    else if (d.prayer) openPrayerEditor(prayers.list.find(p => p.id === d.prayer));
    else if (d.pfilter) { u.filter = d.pfilter; rerender({ keepScroll: true }); }
    else if (d.hlcolor !== undefined) { u.hlColor = d.hlcolor; rerender({ keepScroll: true }); }
  });
  searchBox(root, 'pr-q', 'text');
  searchBox(root, 'hl-q', 'hlText');
}

// ---------- Study notebook ----------

export function openNotebook(id) {
  let s = featured.byId(id);
  if (!s) return;
  s = structuredClone(s);
  let pending = null;
  const flush = async () => { if (pending) { clearTimeout(pending); pending = null; s = structuredClone(await featured.saveStudy(s)); } };
  const later = (sheet) => {
    clearTimeout(pending);
    const tag = sheet.querySelector('[data-saved]');
    if (tag) tag.textContent = 'Saving\u2026';
    pending = setTimeout(async () => { pending = null; await featured.saveStudy(s); if (tag) tag.textContent = 'Saved'; }, 600);
  };

  openSheet({
    title: s.title || 'Study', wide: true,
    onClose: async () => { await flush(); rerender({ keepScroll: true }); },
    build(sheet, close) {
      const body = $('.sheet-body', sheet);
      $('[data-sheet="cancel"]', sheet).textContent = 'Close';
      $('.sheet-head-end', sheet).innerHTML = `<span class="saved-tag" data-saved aria-live="polite">Saved as you write</span>`;
      const isFeat = () => featured.isFeatured(s.id);
      const linked = () => prayers.list.filter(p => p.studyId === s.id).sort((a, b) => b.date.localeCompare(a.date));
      const draw = () => {
        const entries = [...s.entries].sort((a, b) => b.date.localeCompare(a.date));
        body.innerHTML = `
          <div class="nb-cover">${studyCard(s, { editable: false, compact: true, label: isFeat() ? 'Featured Study' : 'Study' })}</div>
          <div class="nb-actions">
            <button class="btn" data-act="details">${icon('pencil', 16)} Edit Cover and Details</button>
            ${isFeat() ? `<span class="plan-done">${icon('check', 16)} Featured on Home</span>` : `<button class="btn" data-act="feature">${icon('home', 16)} Feature on Home</button>`}
            <button class="btn" data-act="print">${icon('download', 16)} Print or Save PDF</button>
          </div>

          <section class="form-group nb-page">
            <h3>Scripture</h3>
            <p class="field-note">${esc(reference(s))}. Type or paste the verses from the translation you prefer.</p>
            <label class="field"><span class="sr">Scripture text</span><textarea data-page="passage" rows="4">${esc(s.passage || '')}</textarea></label>
          </section>

          ${PAGES.map(([k, title, hint]) => `
          <section class="form-group nb-page">
            <h3>${esc(title)}</h3>
            <label class="field"><span class="sr">${esc(title)}</span><textarea data-page="${k}" rows="${k === 'notes' ? 6 : 4}" placeholder="${esc(hint)}">${esc(s[k] || '')}</textarea></label>
          </section>`).join('')}

          <section class="form-group">
            <div class="well-log-head"><h3>Scripture highlights</h3><button class="btn small" data-act="add-hl">${icon('plus', 16)} Add Highlight</button></div>
            ${s.highlights.length ? `<div class="hl-list">${s.highlights.map(h => highlightCard(h, s)).join('')}</div>` : '<p class="empty small">Mark verses that speak to you. They also gather under Highlights.</p>'}
          </section>

          <section class="form-group">
            <div class="well-log-head"><h3>Study journal</h3><button class="btn small" data-act="add-entry">${icon('plus', 16)} Today's Notes</button></div>
            ${entries.length ? `<ul class="nb-entries">${entries.map(en => `
              <li><button class="nb-entry" data-entry="${esc(en.id)}"><small>${esc(fmt(en.date, { weekday: 'short', month: 'short', day: 'numeric' }))}</small><span>${esc(en.text)}</span></button></li>`).join('')}</ul>`
              : '<p class="empty small">Add a short note each day you spend in this study.</p>'}
          </section>

          <section class="form-group">
            <div class="well-log-head"><h3>Prayers from this study</h3><button class="btn small" data-act="add-prayer">${icon('plus', 16)} Prayer Request</button></div>
            ${linked().length ? `<div class="prayer-list">${linked().map(prayerRow).join('')}</div>` : '<p class="empty small">Prayer requests you link to this study appear here and in the Prayer Journal.</p>'}
          </section>

          ${isFeat() ? '<p class="field-note">To remove this study, feature another one on Home first.</p>' : `<div class="event-actions form-group"><button class="btn danger-outline" data-act="delete">${icon('trash', 18)} Delete Study</button></div>`}`;
      };

      body.addEventListener('input', e => {
        const k = e.target.dataset.page;
        if (!k) return;
        s[k] = e.target.value;
        later(sheet);
      });

      sheet.addEventListener('click', async e => {
        const b = e.target.closest('button');
        if (!b) return;
        const act = b.dataset.act;
        if (act === 'details') {
          await flush();
          close();
          openStudyEditor({ study: featured.byId(s.id), onSaved: saved => openNotebook(saved.id) });
        } else if (act === 'feature') {
          await flush(); await featured.feature(s.id); s = structuredClone(featured.byId(s.id)); draw(); toast('Featured on Home');
        } else if (act === 'print') {
          await flush(); printStudy(featured.byId(s.id), linked());
        } else if (act === 'add-hl' || b.dataset.editHl) {
          await flush();
          const h = b.dataset.editHl ? s.highlights.find(x => x.id === b.dataset.editHl) : null;
          const result = await openHighlightEditor(h, s);
          if (!result) return;
          if (result.delete) s.highlights = s.highlights.filter(x => x.id !== h.id);
          else if (h) s.highlights = s.highlights.map(x => x.id === h.id ? result : x);
          else s.highlights.push(result);
          s = structuredClone(await featured.saveStudy(s)); draw();
        } else if (act === 'add-entry' || b.dataset.entry) {
          await flush();
          const en = b.dataset.entry ? s.entries.find(x => x.id === b.dataset.entry) : null;
          const result = await openEntryNote(en);
          if (!result) return;
          if (result.delete) s.entries = s.entries.filter(x => x.id !== en.id);
          else if (en) s.entries = s.entries.map(x => x.id === en.id ? result : x);
          else s.entries.push(result);
          s = structuredClone(await featured.saveStudy(s)); draw();
        } else if (act === 'add-prayer') {
          await flush();
          openPrayerEditor(null, { kind: 'request', studyId: s.id, onDone: draw });
        } else if (b.dataset.prayer) {
          openPrayerEditor(prayers.list.find(p => p.id === b.dataset.prayer), { onDone: draw });
        } else if (act === 'delete') {
          const extra = s.highlights.length + s.entries.length;
          const ok = await confirmDialog({ title: `Delete \u201C${s.title || 'this study'}\u201D?`, message: `Its notes${extra ? `, ${plural(s.highlights.length, 'highlight')} and ${plural(s.entries.length, 'journal note')}` : ''} will be removed. Linked prayers stay in your Prayer Journal. This cannot be undone.` });
          if (ok) {
            clearTimeout(pending); pending = null;
            for (const p of linked()) await savePrayer({ ...p, studyId: null });
            await featured.deletePast(s.id);
            close(); toast('Study deleted');
          }
        }
      });
      draw();
    }
  });
}

function openHighlightEditor(h, study) {
  return new Promise(resolve => {
    const d = h ? { ...h } : { id: uid(), ref: reference(study), text: '', note: '', color: 'gold', added: new Date().toISOString() };
    let result = null;
    openSheet({
      title: h ? 'Highlight' : 'New Highlight',
      onClose: () => resolve(result),
      build(sheet, close) {
        const body = $('.sheet-body', sheet);
        $('.sheet-head-end', sheet).innerHTML = `<button class="text-btn strong" data-act="save">Save</button>`;
        const draw = () => {
          body.innerHTML = `
            <label class="field"><span>Reference</span><input id="hl-ref" type="text" maxlength="60" value="${esc(d.ref)}" placeholder="For example: John 3:16"></label>
            <label class="field"><span>Verse text</span><textarea id="hl-text" rows="3" placeholder="Type or paste the verse">${esc(d.text)}</textarea></label>
            <label class="field"><span>Your note</span><textarea id="hl-note" rows="2" placeholder="Why this verse speaks to you (optional)">${esc(d.note)}</textarea></label>
            <div><p class="field-note">Highlight color</p>
              <div class="hl-filter">${Object.entries(HIGHLIGHT_COLORS).map(([k, c]) => `<button class="hl-chip${d.color === k ? ' on' : ''}" role="radio" aria-checked="${d.color === k}" data-color="${k}" style="--hl:${c.color}"><i></i>${c.name}</button>`).join('')}</div></div>
            ${h ? `<div class="event-actions form-group"><button class="btn danger-outline" data-act="delete">${icon('trash', 18)} Delete Highlight</button></div>` : ''}`;
        };
        body.addEventListener('input', e => {
          if (e.target.id === 'hl-ref') d.ref = e.target.value;
          else if (e.target.id === 'hl-text') d.text = e.target.value;
          else if (e.target.id === 'hl-note') d.note = e.target.value;
        });
        sheet.addEventListener('click', async e => {
          const b = e.target.closest('button');
          if (!b) return;
          if (b.dataset.color) { d.color = b.dataset.color; draw(); }
          else if (b.dataset.act === 'save') {
            if (!d.ref.trim()) { toast('Please add the reference'); return; }
            result = { ...d, ref: d.ref.trim(), text: d.text.trim(), note: d.note.trim() }; close();
          } else if (b.dataset.act === 'delete') {
            const ok = await confirmDialog({ title: 'Delete this highlight?', message: `${d.ref} will be removed from this study. This cannot be undone.` });
            if (ok) { result = { delete: true }; close(); }
          }
        });
        draw();
      }
    });
  });
}

function openEntryNote(en) {
  return new Promise(resolve => {
    const d = en ? { ...en } : { id: uid(), date: localISODate(), text: '' };
    let result = null;
    openSheet({
      title: en ? 'Study Note' : "Today's Notes",
      onClose: () => resolve(result),
      build(sheet, close) {
        const body = $('.sheet-body', sheet);
        $('.sheet-head-end', sheet).innerHTML = `<button class="text-btn strong" data-act="save">Save</button>`;
        body.innerHTML = `
          <label class="field narrow"><span>Date</span><input id="en-date" type="date" value="${esc(d.date)}"></label>
          <label class="field"><span>Notes</span><textarea id="en-text" rows="6" placeholder="What stood out to you today?">${esc(d.text)}</textarea></label>
          ${en ? `<div class="event-actions form-group"><button class="btn danger-outline" data-act="delete">${icon('trash', 18)} Delete Note</button></div>` : ''}`;
        sheet.addEventListener('click', async e => {
          const b = e.target.closest('button');
          if (!b) return;
          if (b.dataset.act === 'save') {
            d.text = $('#en-text', body).value.trim();
            d.date = $('#en-date', body).value || d.date;
            if (!d.text) { toast('Please write a note first'); return; }
            result = d; close();
          } else if (b.dataset.act === 'delete') {
            const ok = await confirmDialog({ title: 'Delete this note?', message: 'This cannot be undone.' });
            if (ok) { result = { delete: true }; close(); }
          }
        });
      }
    });
  });
}

// ---------- Prayer editor ----------

export function openPrayerEditor(existing = null, { kind = 'request', studyId = null, date, onDone } = {}) {
  const isNew = !existing;
  const d = existing ? structuredClone(existing) : { ...newPrayer(kind, date), studyId };
  openSheet({
    title: isNew ? PRAYER_KINDS[d.kind].name : 'Prayer', wide: true,
    build(sheet, close) {
      const body = $('.sheet-body', sheet);
      $('.sheet-head-end', sheet).innerHTML = `<button class="text-btn strong" data-act="save">Save</button>`;
      const draw = () => {
        body.innerHTML = `
          <div class="segmented" role="radiogroup" aria-label="Kind">
            ${Object.entries(PRAYER_KINDS).map(([k, v]) => `<button role="radio" aria-checked="${d.kind === k}" data-kind="${k}">${v.name}</button>`).join('')}
          </div>
          <section class="form-group">
            <label class="field"><span>Title</span><input id="pe-title" type="text" maxlength="80" value="${esc(d.title)}" placeholder="${d.kind === 'thanks' ? 'What you are thankful for' : d.kind === 'request' ? 'What you are praying for' : 'Optional'}"></label>
            <div class="field-row">
              ${d.kind === 'request' ? `<label class="field"><span>Praying for</span><input id="pe-for" type="text" maxlength="60" value="${esc(d.forWhom)}" placeholder="A name (optional)"></label>` : ''}
              <label class="field narrow"><span>Date</span><input id="pe-date" type="date" value="${esc(d.date)}"></label>
            </div>
            <label class="field"><span>${d.kind === 'prayer' ? 'Your prayer' : 'Details'}</span><textarea id="pe-text" rows="${d.kind === 'prayer' ? 8 : 4}">${esc(d.text)}</textarea></label>
            <label class="field"><span>Linked study</span><select id="pe-study"><option value="">None</option>${featured.all().map(s => `<option value="${esc(s.id)}"${d.studyId === s.id ? ' selected' : ''}>${esc(s.title || 'Untitled study')} (${esc(reference(s))})</option>`).join('')}</select></label>
          </section>
          ${d.kind === 'request' ? `
          <section class="form-group answered-box">
            <label class="switch-row"><span><strong>Answered</strong></span><input id="pe-answered" type="checkbox" class="switch"${d.answered ? ' checked' : ''}></label>
            ${d.answered ? `
              <label class="field narrow"><span>Answered on</span><input id="pe-adate" type="date" value="${esc(d.answeredOn || localISODate())}"></label>
              <label class="field"><span>How it was answered</span><textarea id="pe-answer" rows="3" placeholder="Write down how God answered">${esc(d.answer)}</textarea></label>` : ''}
          </section>` : ''}
          ${isNew ? '' : `<div class="event-actions form-group"><button class="btn danger-outline" data-act="delete">${icon('trash', 18)} Delete</button></div>`}`;
      };
      const read = () => {
        const v = id => body.querySelector('#' + id);
        if (v('pe-title')) d.title = v('pe-title').value;
        if (v('pe-for')) d.forWhom = v('pe-for').value;
        if (v('pe-date')?.value) d.date = v('pe-date').value;
        if (v('pe-text')) d.text = v('pe-text').value;
        if (v('pe-study')) d.studyId = v('pe-study').value || null;
        if (v('pe-adate')?.value) d.answeredOn = v('pe-adate').value;
        if (v('pe-answer')) d.answer = v('pe-answer').value;
      };
      body.addEventListener('change', e => {
        if (e.target.id === 'pe-answered') { read(); d.answered = e.target.checked; if (d.answered && !d.answeredOn) d.answeredOn = localISODate(); draw(); }
      });
      sheet.addEventListener('click', async e => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.kind) { read(); d.kind = b.dataset.kind; draw(); }
        else if (b.dataset.act === 'save') {
          read();
          if (!d.title.trim() && !d.text.trim()) { toast('Please write a title or a few words'); return; }
          await savePrayer(d);
          close(); rerender({ keepScroll: true }); onDone?.();
          toast(d.answered && !existing?.answered ? 'Marked as answered. Praise God!' : 'Saved to your Prayer Journal');
        } else if (b.dataset.act === 'delete') {
          const ok = await confirmDialog({ title: 'Delete this prayer?', message: `\u201C${prayerTitle(d)}\u201D will be removed from your Prayer Journal. This cannot be undone.` });
          if (ok) { await deletePrayer(d.id); close(); rerender({ keepScroll: true }); onDone?.(); toast('Prayer deleted'); }
        }
      });
      draw();
    }
  });
}
