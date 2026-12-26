// My Journal: start a page, then search, filter, sort and print what you have written.
import { esc, roman, parseLocalDate, localISODate } from '../util.js';
import { sectionIndex, icon } from '../sections.js';
import { state, render as rerender } from '../state.js';
import { journal, KINDS, MOODS, query, entryText, entryTitle } from '../journal.js';
import { printEntries } from '../print.js';
import { openEntryEditor } from './entry-editor.js';

function ui() {
  if (!state.ui.journal) state.ui.journal = { text: '', kind: 'all', mood: 'all', favorites: false, sort: 'newest' };
  return state.ui.journal;
}

export function entryCard(e) {
  const d = parseLocalDate(e.date);
  const mood = MOODS[e.mood];
  const text = entryText(e);
  return `
    <button class="jcard" data-entry="${esc(e.id)}">
      <span class="jdate" aria-hidden="true"><small>${esc(d.toLocaleDateString(undefined, { weekday: 'short' }))}</small><strong>${d.getDate()}</strong></span>
      <span class="jbody">
        <span class="jtitle">${esc(entryTitle(e))}${e.favorite ? ' <span class="jstar" aria-label="Favorite">\u2605</span>' : ''}</span>
        <span class="jmeta">${icon(KINDS[e.kind]?.icon || 'journal', 14)} ${esc(KINDS[e.kind]?.name || 'Diary')}${mood ? ` \u00B7 ${mood.face} ${esc(mood.name)}` : ''}${e.attachments.length ? ` \u00B7 ${icon('clip', 13)} ${e.attachments.length}` : ''}
          <span class="sr">, ${esc(d.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }))}</span></span>
        ${text ? `<span class="jexcerpt">${esc(text.slice(0, 260))}</span>` : ''}
      </span>
    </button>`;
}

export function render() {
  const u = ui();
  const filtering = u.text || u.kind !== 'all' || u.mood !== 'all' || u.favorites;
  const list = query(u);
  const groups = [];
  if (u.sort === 'title') groups.push({ label: '', items: list });
  else for (const e of list) {
    const label = parseLocalDate(e.date).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    const g = groups[groups.length - 1];
    if (g && g.label === label) g.items.push(e); else groups.push({ label, items: [e] });
  }
  const today = localISODate();
  const todayCount = journal.entries.filter(e => e.date === today).length;

  return `
    <section class="journal">
      <header class="page-head cal-head">
        <div>
          <p class="eyebrow">Chapter ${roman(sectionIndex('journal') + 1)}</p>
          <h1 class="display">My Journal</h1>
          <p class="motto">Write it down. It is part of your story.</p>
        </div>
        <button class="btn primary" data-new-entry="diary">${icon('pencil', 18)} Write Today's Page</button>
      </header>

      <section class="start-page" aria-label="Start a page">
        <p class="eyebrow soft">Start a page</p>
        <div class="kind-row">
          ${Object.entries(KINDS).map(([k, v]) => `<button class="kind-tile" data-new-entry="${k}">${icon(v.icon, 20)}<span>${esc(v.name)}</span></button>`).join('')}
        </div>
        ${todayCount ? `<p class="field-note">You have written ${todayCount} ${todayCount === 1 ? 'page' : 'pages'} today.</p>` : ''}
      </section>

      ${journal.entries.length ? `
      <div class="jtools">
        <label class="field jsearch"><span class="sr">Search your journal</span><input type="search" id="j-q" value="${esc(u.text)}" placeholder="Search your journal"></label>
        <label class="field"><span class="sr">Kind</span><select id="j-kind"><option value="all">All kinds</option>${Object.entries(KINDS).map(([k, v]) => `<option value="${k}"${u.kind === k ? ' selected' : ''}>${esc(v.name)}</option>`).join('')}</select></label>
        <label class="field"><span class="sr">Mood</span><select id="j-mood"><option value="all">Any mood</option>${Object.entries(MOODS).map(([k, m]) => `<option value="${k}"${u.mood === k ? ' selected' : ''}>${m.face} ${esc(m.name)}</option>`).join('')}</select></label>
        <label class="field"><span class="sr">Sort</span><select id="j-sort">
          <option value="newest"${u.sort === 'newest' ? ' selected' : ''}>Newest first</option>
          <option value="oldest"${u.sort === 'oldest' ? ' selected' : ''}>Oldest first</option>
          <option value="title"${u.sort === 'title' ? ' selected' : ''}>By title</option></select></label>
        <button class="cat-chip${u.favorites ? '' : ' off'}" data-fav-filter aria-pressed="${u.favorites}" style="--ev:var(--accent)">\u2605 Favorites</button>
      </div>
      <div class="jsummary">
        <span class="soft" aria-live="polite">${list.length} ${list.length === 1 ? 'entry' : 'entries'}${filtering ? ` of ${journal.entries.length}` : ''}</span>
        ${list.length ? `<button class="text-btn" data-print-list>${icon('download', 16)} Print or Save as PDF</button>` : ''}
      </div>
      ${groups.map(g => `
        ${g.label ? `<h2 class="jmonth">${esc(g.label)}</h2>` : ''}
        <div class="jlist">${g.items.map(entryCard).join('')}</div>`).join('') || '<p class="empty">No entries match. Try another word or clear the filters.</p>'}
      ` : `
      <div class="jempty">
        <p class="motto">Your first page is waiting.</p>
        <p class="soft">Pick a kind of page above. Everything you write stays on this device.</p>
      </div>`}
    </section>`;
}

let searchTimer = null;

export function bind(root) {
  const u = ui();
  root.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.newEntry) openEntryEditor(null, { kind: b.dataset.newEntry });
    else if (b.dataset.entry) {
      const entry = journal.entries.find(x => x.id === b.dataset.entry);
      if (entry) openEntryEditor(entry);
    } else if (b.hasAttribute('data-fav-filter')) { u.favorites = !u.favorites; rerender({ keepScroll: true }); }
    else if (b.hasAttribute('data-print-list')) {
      const list = query(u);
      printEntries(u.sort === 'title' ? list : [...list].sort((a, c) => a.date.localeCompare(c.date)), 'My Journal');
    }
  });
  root.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'j-kind') u.kind = t.value;
    else if (t.id === 'j-mood') u.mood = t.value;
    else if (t.id === 'j-sort') u.sort = t.value;
    else return;
    rerender({ keepScroll: true });
  });
  const q = root.querySelector('#j-q');
  q?.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      u.text = q.value;
      const pos = q.selectionStart;
      rerender({ keepScroll: true });
      const again = document.querySelector('#j-q');
      if (again) { again.focus({ preventScroll: true }); again.setSelectionRange(pos, pos); }
    }, 250);
  });
}
