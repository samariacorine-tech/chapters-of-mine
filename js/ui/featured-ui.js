// The featured Bible study: the signature Home card and its editor.
import { esc, $, $$, parseLocalDate } from '../util.js';
import { icon } from '../sections.js';
import { state, render } from '../state.js';
import { BOOKS, chaptersIn } from '../bible.js';
import { ARTWORKS, artworkBackground } from '../textures.js';
import { featured, reference, endDate, totalDays, dayNumber, isComplete, DURATIONS, LAYOUTS, NOTEBOOK } from '../featured.js';
import { openSheet, confirmDialog, toast } from './dialogs.js';

const fmtDate = iso => parseLocalDate(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

function progress(s) {
  const day = dayNumber(s);
  if (day) {
    const pct = Math.round((day / totalDays(s)) * 100);
    return `<div class="study-progress" aria-label="Day ${day} of ${totalDays(s)}">
      <span>Day ${day} of ${totalDays(s)}</span><span class="bar"><i style="width:${pct}%"></i></span></div>`;
  }
  if (isComplete(s)) return `<div class="study-progress">${icon('check', 16)}<span>Study period complete. Choose your next chapter.</span></div>`;
  return `<div class="study-progress"><span>Begins ${esc(fmtDate(s.startDate))}</span></div>`;
}

/** The card. `editable` adds the Change Study button. */
export function studyCard(s, { editable = true, compact = false, label = 'Featured Study' } = {}) {
  const art = ARTWORKS[s.artwork] || ARTWORKS.cheetahLeather;
  const accent = s.useThemeColors ? 'var(--accent)' : esc(s.tint);
  const passage = (s.passage || '').trim();
  return `
    <article class="study-card layout-${esc(s.layout)} art-${art.light ? 'light' : 'dark'}${compact ? ' compact' : ''}" style="--study-accent:${accent}" aria-label="Featured study: ${esc(s.title)}, ${esc(reference(s))}">
      <div class="study-art" style="background:${artworkBackground(s.artwork, state.prefs.patternStrength)}"></div>
      <div class="study-text">
        <p class="eyebrow study-eyebrow">${esc(label)} &middot; ${esc(DURATIONS[s.duration]?.label || 'This Week')}</p>
        <h2 class="study-title">${esc(s.title || 'Untitled study')}</h2>
        <p class="study-ref">${esc(reference(s))}</p>
        <p class="study-passage">${passage ? `&ldquo;${esc(passage)}&rdquo;` : 'Add the verses you are studying with Change Study.'}</p>
        ${progress(s)}
      </div>
      ${editable ? `<button class="study-change glass" data-action="edit-study">${icon('pencil', 16)} Change Study</button>` : ''}
    </article>`;
}

// ---------- Editor ----------

/**
 * Edit a study's details and cover. With no options it edits the study featured on Home.
 * `study` edits a study from the library; `isNew` adds a new one to the library.
 */
export function openStudyEditor(opts = {}) {
  const library = !!(opts.study || opts.isNew);
  let draft = structuredClone(opts.study || featured.current);
  const isNew = !!opts.isNew;
  const featuredNow = !isNew && featured.isFeatured(draft.id);
  const cardLabel = featuredNow ? 'Featured Study' : 'Study';

  openSheet({
    title: isNew ? 'New Study' : library ? 'Study Details' : 'Featured Study',
    wide: true,
    build(sheet, close) {
      const body = $('.sheet-body', sheet);
      $('.sheet-head-end', sheet).innerHTML = `<button class="text-btn strong" data-act="save">Save</button>`;

      const draw = () => {
        const chapters = chaptersIn(draft.book);
        body.innerHTML = `
          <div class="editor-preview">${studyCard(draft, { editable: false, label: cardLabel })}</div>

          <section class="form-group">
            <h3>Study</h3>
            <label class="field"><span>Study title</span><input id="st-title" type="text" value="${esc(draft.title)}" maxlength="80" placeholder="For example: Walking in Faith"></label>
            <div class="field-row">
              <label class="field"><span>Book</span>
                <select id="st-book">${BOOKS.map(b => `<option${b.name === draft.book ? ' selected' : ''}>${esc(b.name)}</option>`).join('')}</select>
              </label>
              <label class="field narrow"><span>Chapter</span>
                <select id="st-chapter">${Array.from({ length: chapters }, (_, i) => i + 1).map(n => `<option value="${n}"${n === draft.chapter ? ' selected' : ''}>${n}</option>`).join('')}</select>
              </label>
            </div>
            <label class="switch-row"><span>Specific verses</span><input id="st-verses" type="checkbox" class="switch"${draft.verseStart ? ' checked' : ''}></label>
            ${draft.verseStart ? `
            <div class="field-row">
              <label class="field narrow"><span>First verse</span><input id="st-v1" type="number" inputmode="numeric" min="1" max="176" value="${draft.verseStart}"></label>
              <label class="field narrow"><span>Last verse</span><input id="st-v2" type="number" inputmode="numeric" min="1" max="176" value="${draft.verseEnd || draft.verseStart}"></label>
            </div>` : ''}
            <p class="field-note">Reference: <strong id="st-ref">${esc(reference(draft))}</strong></p>
          </section>

          <section class="form-group">
            <h3>Scripture text</h3>
            <label class="field"><span class="sr">Scripture text</span><textarea id="st-passage" rows="4" placeholder="Type or paste the verses">${esc(draft.passage)}</textarea></label>
            <p class="field-note">Type or paste the verses from the translation you prefer.</p>
          </section>

          <section class="form-group">
            <h3>Duration</h3>
            <div class="segmented" role="radiogroup" aria-label="Study length">
              ${Object.entries(DURATIONS).map(([k, v]) => `<button role="radio" aria-checked="${draft.duration === k}" data-dur="${k}">${v.name}</button>`).join('')}
            </div>
            <div class="field-row">
              <label class="field"><span>Starts</span><input id="st-start" type="date" value="${esc(draft.startDate)}"></label>
              <div class="field"><span>Ends</span><output>${esc(endDate(draft).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }))}</output></div>
            </div>
          </section>

          <section class="form-group">
            <h3>Cover artwork</h3>
            <div class="art-row" role="radiogroup" aria-label="Cover artwork">
              ${Object.entries(ARTWORKS).map(([k, v]) => `
                <button class="art-tile${draft.artwork === k ? ' selected' : ''}" role="radio" aria-checked="${draft.artwork === k}" data-art="${k}">
                  <span class="art-swatch" style="background:${artworkBackground(k, state.prefs.patternStrength)}"></span>
                  <span>${esc(v.name)}</span>
                </button>`).join('')}
            </div>
          </section>

          <section class="form-group">
            <h3>Background design and colors</h3>
            <div class="segmented" role="radiogroup" aria-label="Card design">
              ${Object.entries(LAYOUTS).map(([k, v]) => `<button role="radio" aria-checked="${draft.layout === k}" data-layout="${k}">${v}</button>`).join('')}
            </div>
            <label class="switch-row"><span>Use theme colors</span><input id="st-themecolors" type="checkbox" class="switch"${draft.useThemeColors ? ' checked' : ''}></label>
            ${draft.useThemeColors ? '' : `<label class="switch-row"><span>Accent color</span><input id="st-tint" type="color" value="${esc(draft.tint)}"></label>`}
          </section>

          ${!library && featured.past.length ? `
          <section class="form-group">
            <h3>Earlier featured studies</h3>
            <ul class="past-list">
              ${featured.past.map(p => `
                <li>
                  <span class="past-art" style="background:${artworkBackground(p.artwork, state.prefs.patternStrength)}"></span>
                  <span class="past-text"><strong>${esc(p.title)}</strong><small>${esc(reference(p))} &middot; ${esc(fmtDate(p.startDate))}</small></span>
                  <button class="btn small" data-refeature="${esc(p.id)}">Feature Again</button>
                  <button class="btn small ghost danger-text" data-delete="${esc(p.id)}" aria-label="Delete ${esc(p.title)}">Delete</button>
                </li>`).join('')}
            </ul>
            <p class="field-note">Studies stay here when you feature a new one.</p>
          </section>` : ''}

          <div class="save-bar">
            ${library ? `
            ${isNew ? `<button class="btn" data-act="save">Save to My Studies</button><button class="btn primary" data-act="save-feature">Save and Feature on Home</button>`
              : `<button class="btn primary" data-act="save">Save Changes</button>`}` : `
            <button class="btn" data-act="save">Save Changes to This Study</button>
            <button class="btn primary" data-act="save-new">Feature as a New Study</button>`}
          </div>`;
      };

      const refreshPreview = () => {
        $('.editor-preview', body).innerHTML = studyCard(draft, { editable: false, label: cardLabel });
        const ref = $('#st-ref', body);
        if (ref) ref.textContent = reference(draft);
      };

      body.addEventListener('input', e => {
        const t = e.target;
        if (t.id === 'st-title') draft.title = t.value;
        else if (t.id === 'st-passage') draft.passage = t.value;
        else if (t.id === 'st-v1' || t.id === 'st-v2') {
          const v1 = Math.max(1, Math.min(176, parseInt($('#st-v1', body).value, 10) || 1));
          const v2 = Math.max(v1, Math.min(176, parseInt($('#st-v2', body).value, 10) || v1));
          draft.verseStart = v1;
          draft.verseEnd = v2;
        } else if (t.id === 'st-tint') draft.tint = t.value;
        else return;
        refreshPreview();
      });

      body.addEventListener('change', e => {
        const t = e.target;
        if (t.id === 'st-book') {
          draft.book = t.value;
          draft.chapter = Math.min(draft.chapter, chaptersIn(draft.book));
          draw();
        } else if (t.id === 'st-chapter') {
          draft.chapter = parseInt(t.value, 10);
          refreshPreview();
        } else if (t.id === 'st-verses') {
          draft.verseStart = t.checked ? 1 : null;
          draft.verseEnd = t.checked ? 1 : null;
          draw();
        } else if (t.id === 'st-start' && t.value) {
          draft.startDate = t.value;
          draw();
        } else if (t.id === 'st-themecolors') {
          draft.useThemeColors = t.checked;
          draw();
        }
      });

      sheet.addEventListener('click', async e => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.dur) { draft.duration = b.dataset.dur; draw(); }
        else if (b.dataset.art) { draft.artwork = b.dataset.art; draw(); }
        else if (b.dataset.layout) { draft.layout = b.dataset.layout; draw(); }
        else if (b.dataset.refeature) {
          await featured.refeature(b.dataset.refeature);
          close(); render({ keepScroll: true }); toast('Study featured again');
        } else if (b.dataset.delete) {
          const study = featured.past.find(p => p.id === b.dataset.delete);
          const ok = await confirmDialog({
            title: 'Delete this study permanently?',
            message: `\u201C${study?.title || 'This study'}\u201D will be removed. This cannot be undone.`
          });
          if (ok) { await featured.deletePast(b.dataset.delete); draw(); }
        } else if (library && (b.dataset.act === 'save' || b.dataset.act === 'save-feature')) {
          if (!draft.title.trim()) { toast('Please give the study a title'); $('#st-title', body)?.focus(); return; }
          draft.title = draft.title.trim();
          const saved = isNew ? await featured.addStudy(draft) : await featured.saveStudy(draft);
          if (b.dataset.act === 'save-feature') await featured.feature(saved.id);
          close(); render({ keepScroll: true });
          toast(b.dataset.act === 'save-feature' ? 'Study saved and featured on Home' : isNew ? 'Study saved' : 'Study details saved');
          opts.onSaved?.(saved);
        } else if (b.dataset.act === 'save' || b.dataset.act === 'save-new') {
          if (!draft.title.trim()) { toast('Please give the study a title'); $('#st-title', body)?.focus(); return; }
          draft.title = draft.title.trim();
          if (b.dataset.act === 'save-new') await featured.featureNew({ ...draft, ...NOTEBOOK() });
          else await featured.update(draft);
          close(); render({ keepScroll: true });
          toast(b.dataset.act === 'save-new' ? 'New study featured' : 'Study saved');
        }
      });

      draw();
    }
  });
}
