// Front and rear anatomy, drawn as vector shapes so each muscle can be highlighted on its own.
// Each muscle shape is drawn for the left side and mirrored for the right.

import { MUSCLES } from './exercises.js';

const mirror = d => `<g transform="translate(200 0) scale(-1 1)">${d}</g>`;
const both = d => d + mirror(d);

/** The body outline (skin), shared by both views. */
const SILHOUETTE = `
  <circle cx="100" cy="30" r="19"/>
  <path d="M91 46h18l2 12H89z"/>
  <path d="M100 56c-14 0-30 2-38 10-7 7-9 18-10 30l-6 46c-2 14-4 28-4 40l-3 22c-1 5 4 7 6 3l6-20c3-10 5-22 8-34l5-26 3 22c1 10 0 20-2 30-4 22-6 46-4 70l4 52c1 10 0 22 1 30l2 12c1 4 12 4 12 0l1-14c1-10 1-20 2-30l4-48c1-14 3-30 5-44l4-24 4 24c2 14 4 30 5 44l4 48c1 10 1 20 2 30l1 14c0 4 11 4 12 0l2-12c1-8 0-20 1-30l4-52c2-24 0-48-4-70-2-10-3-20-2-30l3-22 5 26c3 12 5 24 8 34l6 20c2 4 7 2 6-3l-3-22c0-12-2-26-4-40l-6-46c-1-12-3-23-10-30-8-8-24-10-38-10z"/>`;

const FRONT = {
  traps: both('<path d="M90 56 77 66l14-2z"/>'),
  shoulders: both('<path d="M75 64c-9 1-16 7-18 17-1 6 0 12 2 16 5-6 12-12 21-15l3-14z"/>'),
  chest: both('<path d="M99 68c-10-1-19 1-23 8-3 6-2 14 2 19 6 6 15 7 21 5z"/>'),
  biceps: both('<path d="M59 100c-4 8-6 18-6 28 4 2 9 2 12 0 2-9 3-19 2-28-2-3-6-3-8 0z"/>'),
  forearms: both('<path d="M53 132c-3 12-6 26-7 38 3 2 6 2 8 0 3-12 7-25 9-38-3-2-7-2-10 0z"/>'),
  abs: '<path d="M90 104h20c1 20 1 42-1 60-4 6-14 6-18 0-2-18-2-40-1-60z"/><path d="M91 118h18M90 133h20M91 148h18M100 104v64" fill="none" class="lines"/>',
  obliques: both('<path d="M87 106c-6 2-9 6-10 12 0 16 2 32 6 46l6 4c-2-20-3-42-2-62z"/>'),
  quads: both('<path d="M83 184c-7 14-10 32-10 50 0 12 2 22 5 30 4 3 12 3 16 0 2-14 3-30 2-46-1-12-4-24-8-34z"/>'),
  adductors: both('<path d="M98 190c-3 8-3 22-2 38l1 10c2-14 2-30 2-48z"/>'),
  calves: both('<path d="M79 284c-3 10-3 24-1 36 1 6 3 10 5 12 2-2 4-6 5-12 1-12 0-26-3-36z"/>')
};

const BACK = {
  traps: both('<path d="M100 52c-5 6-15 10-24 13 6 4 13 12 17 22 3 6 5 12 7 18z"/>'),
  shoulders: both('<path d="M75 64c-9 1-16 7-18 17-1 6 0 12 2 16 5-6 12-12 21-15l3-14z"/>'),
  upperBack: both('<path d="M96 76c-6 2-12 4-17 9 2 8 7 14 14 18 3 1 5-1 6-4z"/>'),
  triceps: both('<path d="M59 100c-4 8-6 18-6 28 4 2 9 2 12 0 2-9 3-19 2-28-2-3-6-3-8 0z"/>'),
  forearms: both('<path d="M53 132c-3 12-6 26-7 38 3 2 6 2 8 0 3-12 7-25 9-38-3-2-7-2-10 0z"/>'),
  lats: both('<path d="M79 90c-4 10-4 24-1 36 2 10 7 18 13 24l4-12c1-12 1-24-2-32-4-7-9-12-14-16z"/>'),
  lowerBack: both('<path d="M99 128c-3 1-5 4-5 8l-1 26c2 4 4 6 6 7z"/>'),
  glutes: both('<path d="M98 168c-9-2-18 2-21 10-3 8-1 18 5 22 6 4 14 3 18 0z"/>'),
  hamstrings: both('<path d="M82 206c-6 14-8 32-7 48 1 6 2 12 4 16 4 2 10 2 14 0 2-14 3-30 2-44-1-8-3-14-5-20z"/>'),
  calves: both('<path d="M80 280c-5 8-6 22-3 34 2 8 5 12 8 14 3-2 6-6 7-14 2-12 0-26-4-34z"/>')
};

/**
 * An anatomy figure. `levels` maps muscle id to 0..1 (how strongly to highlight);
 * `interactive` makes each muscle a button-like target with data-muscle.
 */
export function anatomySVG(side, levels = {}, { interactive = false, selected = null, label = '' } = {}) {
  const map = side === 'front' ? FRONT : BACK;
  const muscles = Object.entries(map).map(([id, shapes]) => {
    const level = levels[id] || 0;
    const cls = `mus${level ? ' on' : ''}${selected === id ? ' sel' : ''}`;
    const style = level ? ` style="--lvl:${Math.round(25 + level * 75)}%"` : '';
    const attrs = interactive ? ` data-muscle="${id}" role="button" tabindex="0" aria-label="${MUSCLES[id]?.name || id}" aria-pressed="${selected === id}"` : '';
    return `<g class="${cls}"${style}${attrs}>${shapes}</g>`;
  }).join('');
  return `
    <svg class="anatomy" viewBox="28 6 144 352" role="img" aria-label="${label || (side === 'front' ? 'Front of body' : 'Back of body')}">
      <g class="skin">${SILHOUETTE}</g>
      ${muscles}
      ${side === 'back' ? '<path class="lines" d="M100 56v112" fill="none"/>' : ''}
    </svg>`;
}

/** Highlight levels for an exercise: primary muscles full, secondary lighter. */
export function levelsFor(exercise) {
  const out = {};
  for (const m of exercise.secondary || []) out[m] = 0.35;
  for (const m of exercise.primary || []) out[m] = 1;
  return out;
}

/** Both views side by side. */
export function anatomyPair(levels, opts = {}) {
  return `<div class="anatomy-pair">
    <figure>${anatomySVG('front', levels, opts)}<figcaption>Front</figcaption></figure>
    <figure>${anatomySVG('back', levels, opts)}<figcaption>Back</figcaption></figure>
  </div>`;
}
