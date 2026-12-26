// The opening page of a section that is written in a later phase.
import { esc, roman } from '../util.js';
import { icon, sectionIndex } from '../sections.js';
import { state } from '../state.js';

const divider = () => (state.prefs.dividers ? '<div class="divider" aria-hidden="true"><i></i><b></b><i></i></div>' : '');

export function render(section) {
  return `
    <section class="chapter-page" style="--tab:var(--tab-${sectionIndex(section.id) % 9})">
      <p class="eyebrow">Chapter ${roman(sectionIndex(section.id) + 1)}</p>
      <div class="chapter-icon">${icon(section.icon, 38)}</div>
      <h1 class="display">${esc(section.title)}</h1>
      <p class="motto">${esc(section.motto)}</p>
      ${divider()}
      <div class="chapter-plan">
        <p class="plan-lead">This chapter is written in Phase ${section.phase}. It will hold:</p>
        <ul>${section.features.map(f => `<li>${esc(f)}</li>`).join('')}</ul>
      </div>
    </section>`;
}

export { divider };
