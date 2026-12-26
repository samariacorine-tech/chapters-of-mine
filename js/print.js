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
