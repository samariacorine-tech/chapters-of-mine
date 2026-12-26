// Printing journal entries. The device's print sheet can also save as a PDF
// (on iPad and iPhone: Print, then Share, then Save to Files).
import { esc, parseLocalDate } from './util.js';
import * as store from './store.js';
import { KINDS, MOODS, entryTitle } from './journal.js';

const longDate = iso => parseLocalDate(iso).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

export async function printEntries(entries, heading = '') {
  const root = document.getElementById('print-root');
  const urls = [];
  const pages = [];
  for (const e of entries) {
    const images = [];
    for (const a of e.attachments) {
      if (!(a.type || '').startsWith('image/')) continue;
      const blob = await store.getBlob(a.id);
      if (!blob) continue;
      const url = URL.createObjectURL(blob.blob);
      urls.push(url);
      images.push(`<img src="${url}" alt="${esc(a.name)}">`);
    }
    const others = e.attachments.filter(a => !(a.type || '').startsWith('image/'));
    const mood = MOODS[e.mood];
    pages.push(`
      <article class="print-entry">
        <p class="print-meta">${esc(longDate(e.date))} \u00B7 ${esc((KINDS[e.kind] || KINDS.diary).name)}${mood ? ` \u00B7 ${mood.face} ${esc(mood.name)}` : ''}</p>
        <h1>${esc(entryTitle(e))}</h1>
        ${e.sections.filter(s => s.text.trim() || s.prompt).map(s => `
          ${s.prompt ? `<h2>${esc(s.prompt)}</h2>` : ''}
          ${s.text.trim() ? s.text.trim().split(/\n{2,}/).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('') : '<p class="print-empty">\u2014</p>'}`).join('')}
        ${images.length ? `<div class="print-images">${images.join('')}</div>` : ''}
        ${others.length ? `<p class="print-meta">Attached: ${others.map(a => esc(a.name)).join(', ')}</p>` : ''}
      </article>`);
  }
  root.innerHTML = `
    ${heading ? `<header class="print-cover"><p>Chapters of Mine</p><h1>${esc(heading)}</h1></header>` : ''}
    ${pages.join('')}
    <footer class="print-foot">Chapters of Mine \u00B7 My Life. My Growth. My Chapters.</footer>`;
  await Promise.all([...root.querySelectorAll('img')].map(img => img.decode().catch(() => {})));
  const done = () => {
    root.innerHTML = '';
    urls.forEach(u => URL.revokeObjectURL(u));
    window.removeEventListener('afterprint', done);
  };
  window.addEventListener('afterprint', done);
  window.print();
  // Some browsers do not send afterprint; clean up later in any case.
  setTimeout(done, 120000);
}

const paras = t => (t || '').trim() ? t.trim().split(/\n{2,}/).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('') : '';

/** Print one Bible study: scripture, notebook pages, highlights, journal notes and linked prayers. */
export function printStudy(s, prayers = []) {
  const root = document.getElementById('print-root');
  const name = s.book === 'Psalms' ? 'Psalm' : s.book;
  const ref = !s.verseStart ? `${name} ${s.chapter}` : s.verseEnd > s.verseStart ? `${name} ${s.chapter}:${s.verseStart}\u2013${s.verseEnd}` : `${name} ${s.chapter}:${s.verseStart}`;
  const pages = [['Study notes', s.notes], ['Personal reflections', s.reflections], ['Lessons learned', s.lessons], ['Prayer', s.prayer]].filter(([, t]) => (t || '').trim());
  root.innerHTML = `
    <header class="print-cover"><p>Chapters of Mine \u00B7 Bible Study</p><h1>${esc(s.title || 'Study')}</h1></header>
    <article class="print-entry">
      <p class="print-meta">${esc(ref)} \u00B7 begun ${esc(longDate(s.startDate))}</p>
      ${s.passage ? `<h2>Scripture</h2>${paras(s.passage)}` : ''}
      ${pages.map(([h, t]) => `<h2>${esc(h)}</h2>${paras(t)}`).join('')}
      ${s.highlights.length ? `<h2>Scripture highlights</h2>${s.highlights.map(h => `<p><strong>${esc(h.ref)}</strong>${h.text ? ` \u201C${esc(h.text)}\u201D` : ''}${h.note ? `<br><em>${esc(h.note)}</em>` : ''}</p>`).join('')}` : ''}
      ${s.entries.length ? `<h2>Study journal</h2>${[...s.entries].sort((a, b) => a.date.localeCompare(b.date)).map(e => `<p><strong>${esc(longDate(e.date))}</strong><br>${esc(e.text).replace(/\n/g, '<br>')}</p>`).join('')}` : ''}
      ${prayers.length ? `<h2>Prayers</h2>${prayers.map(p => `<p><strong>${esc(p.title || 'Prayer')}</strong>${p.forWhom ? ` (for ${esc(p.forWhom)})` : ''}${p.text ? `<br>${esc(p.text).replace(/\n/g, '<br>')}` : ''}${p.answered ? `<br><em>Answered ${esc(longDate(p.answeredOn))}${p.answer ? `: ${esc(p.answer)}` : ''}</em>` : ''}</p>`).join('')}` : ''}
    </article>
    <footer class="print-foot">Chapters of Mine \u00B7 My Life. My Growth. My Chapters.</footer>`;
  const done = () => { root.innerHTML = ''; window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  window.print();
  setTimeout(done, 120000);
}
