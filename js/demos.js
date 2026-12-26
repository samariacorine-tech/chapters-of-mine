// Exercise demonstrations: a simple drawn figure that moves through each exercise.
// Every figure is generated here from joint angles and contact points, so nothing is downloaded.
//
// World units: y points up, the floor is y = 0, x points the way the figure faces (side view).
// Angles for limbs are measured from straight down, positive toward +x (forward, or outward in front view).
// The torso angle `t` is measured from straight up, positive leaning toward +x.

const L = { torso: 50, ua: 24, fa: 22, th: 33, sh: 33, foot: 9, head: 8, neck: 4, shoulderW: 11, hipW: 7 };
const rad = d => d * Math.PI / 180;
const dirDown = a => [Math.sin(rad(a)), -Math.cos(rad(a))];
const add = (p, v, k = 1) => [p[0] + v[0] * k, p[1] + v[1] * k];

/** Two-bone reach: the middle joint for a limb from `p` toward target `t`. bend 1 or -1 picks the side. */
function reach(p, t, a, b, bend) {
  const dx = t[0] - p[0], dy = t[1] - p[1];
  const d = Math.min(Math.max(Math.hypot(dx, dy), Math.abs(a - b) + 0.01), a + b - 0.01);
  const base = Math.atan2(dy, dx);
  const off = Math.acos((a * a + d * d - b * b) / (2 * a * d)) * (bend >= 0 ? 1 : -1);
  const j = [p[0] + a * Math.cos(base + off), p[1] + a * Math.sin(base + off)];
  const k = Math.hypot(t[0] - j[0], t[1] - j[1]);
  const end = k > b ? add(j, [(t[0] - j[0]) / k, (t[1] - j[1]) / k], b) : t;
  return [j, end];
}

function limb(root, spec, a, b, mirror, torsoT, leg = false) {
  if (!spec) spec = [0, 0];
  if (spec.to) return reach(root, spec.to, a, b, spec.bend ?? 1);
  const arr = spec.rel ? [spec.rel[0] - torsoT, spec.rel[1] - torsoT, ...spec.rel.slice(2)] : spec;
  let [a1, a2] = arr;
  const s1 = (leg ? arr[3] : arr[2]) ?? 1, s2 = (leg ? arr[4] : arr[3]) ?? 1;
  if (mirror) { a1 = -a1; a2 = -a2; }
  const j = add(root, dirDown(a1), a * s1);
  return [j, add(j, dirDown(a2), b * s2)];
}

const mirrorTarget = (spec, cx) => spec && spec.to ? { ...spec, to: [2 * cx - spec.to[0], spec.to[1]], bend: -(spec.bend ?? 1) } : spec;

/** Joint positions for one pose. */
function solve(p) {
  const front = p.view === 'front';
  const t = p.t || 0;
  const hip = p.hip;
  const up = [Math.sin(rad(t)), Math.cos(rad(t))];
  const chest = add(hip, up, L.torso);
  const side = [Math.cos(rad(t)), -Math.sin(rad(t))];
  const raise = [0, p.shrug || 0];
  const sN = front ? add(add(chest, side, L.shoulderW), raise) : add(chest, raise);
  const sF = front ? add(add(chest, side, -L.shoulderW), raise) : add(chest, raise);
  const hN = front ? add(hip, side, L.hipW) : hip;
  const hF = front ? add(hip, side, -L.hipW) : hip;
  const headDir = p.head != null ? [Math.sin(rad(p.head)), Math.cos(rad(p.head))] : up;
  const head = add(chest, headDir, L.neck + L.head);
  const cx = hip[0];
  const nArm = limb(sN, p.n, L.ua, L.fa, false, t);
  const fArm = p.f ? limb(sF, p.f, L.ua, L.fa, false, t) : limb(sF, front ? mirrorTarget(p.n, cx) : p.n, L.ua, L.fa, front, t);
  const nLeg = limb(hN, p.l, L.th, L.sh, false, t, true);
  const fLeg = p.r ? limb(hF, p.r, L.th, L.sh, false, t, true) : limb(hF, front ? mirrorTarget(p.l, cx) : p.l, L.th, L.sh, front, t, true);
  const footA = (spec, mirror) => {
    const a = spec?.foot ?? (spec && !spec.to ? spec[2] : undefined) ?? 90;
    return mirror ? -a : a;
  };
  const fl = front ? 5 : L.foot;
  const nToe = add(nLeg[1], dirDown(footA(p.l, false)), fl);
  const fToe = add(fLeg[1], dirDown(p.r ? footA(p.r, false) : footA(p.l, front)), fl);
  const mid = add([(hip[0] + chest[0]) / 2, (hip[1] + chest[1]) / 2], [-side[0], -side[1]], 0);
  const arch = p.arch || 0;
  const ctrl = add(mid, [-up[1] * -1, up[0] * -1].map(v => -v), 0);
  // arch bulges the back: perpendicular to the torso, toward "up" when lying face down
  const perp = [-up[1], up[0]];
  const archCtrl = add([(hip[0] + chest[0]) / 2, (hip[1] + chest[1]) / 2], perp, -arch);
  return { hip, chest, sN, sF, hN, hF, head, nArm, fArm, nLeg, fLeg, nToe, fToe, archCtrl, front, p };
}

const lerp = (a, b, k) => a + (b - a) * k;
function mix(a, b, k) {
  if (Array.isArray(a)) return a.map((v, i) => typeof v === 'number' ? lerp(v, b[i] ?? v, k) : v);
  if (a && typeof a === 'object') {
    const o = {};
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (key === 'view' || key === 'bend') o[key] = a[key] ?? b[key];
      else if (a[key] == null || b[key] == null) o[key] = a[key] ?? b[key];
      else o[key] = mix(a[key], b[key], k);
    }
    return o;
  }
  return typeof a === 'number' ? lerp(a, b, k) : a;
}

// ---------- the exercises ----------

const STAND = { hip: [0, 70], t: 0, n: [0, 0], l: { to: [0, 4] } };
const S = (o = {}) => ({ ...STAND, ...o });
const F = (o = {}) => ({ view: 'front', hip: [0, 70], t: 0, n: [6, 4], l: { to: [7, 4], bend: 1 }, ...o });
const SUP_BENCH = { hip: [10, 46], t: -90, l: { to: [48, 4], bend: 1 } };
const PRONE_UP = { hip: [-7, 31], t: 71, n: { to: [40, 1] }, l: { to: [-73, 8], foot: 20 } };
const QUAD = { hip: [0, 37], t: 80, n: [0, 0], l: [0, -90, -90] };

const DEMOS = {
  pushup: { frames: [PRONE_UP, { hip: [-11, 18], t: 82, n: { to: [40, 1], bend: -1 }, l: { to: [-73, 8], foot: 20 } }] },
  'db-bench': { frames: [{ ...SUP_BENCH, n: { to: [-40, 94] } }, { ...SUP_BENCH, n: { to: [-36, 62], bend: -1 } }], props: [{ type: 'bench', from: -64, to: 18, top: 40 }, { type: 'db', at: 'hands', look: 'end' }] },
  'bb-bench': { frames: [{ ...SUP_BENCH, n: { to: [-40, 94] } }, { ...SUP_BENCH, n: { to: [-36, 62], bend: -1 } }], props: [{ type: 'bench', from: -64, to: 18, top: 40 }, { type: 'plate', at: 'hand' }] },
  'db-fly': { top: true, frames: [F({ n: [90, 90, 0.25, 0.25], l: { to: [16, 4] } }), F({ n: [92, 96], l: { to: [16, 4] } })], props: [{ type: 'benchTop' }, { type: 'db', at: 'hands', look: 'end' }] },
  'incline-press': { frames: [
    { hip: [0, 46], t: -40, n: { to: [-26, 130] }, l: { to: [46, 4], bend: 1 } },
    { hip: [0, 46], t: -40, n: { to: [-20, 100], bend: 1 }, l: { to: [46, 4], bend: 1 } }],
    props: [{ type: 'pad' }, { type: 'bench', from: -14, to: 14, top: 40 }, { type: 'db', at: 'hands', look: 'end' }] },
  ohp: { frames: [F({ n: [95, 178] }), F({ n: [172, 178] })], props: [{ type: 'db', at: 'hands', look: 'side' }] },
  'lateral-raise': { frames: [F({ n: [10, 10] }), F({ n: [86, 84] })], props: [{ type: 'db', at: 'hands', look: 'end' }] },
  'front-raise': { frames: [S({ n: [6, 6] }), S({ n: [92, 92] })], props: [{ type: 'db', at: 'hands', look: 'end' }] },
  'face-pull': { frames: [S({ n: { to: [50, 116] } }), S({ n: { to: [14, 126], bend: 1 } })], props: [{ type: 'cable', from: [78, 120] }] },
  'bicep-curl': { frames: [S({ n: [0, 2] }), S({ n: [6, 160] })], props: [{ type: 'db', at: 'hands', look: 'end' }] },
  'hammer-curl': { frames: [S({ n: [0, 2] }), S({ n: [6, 160] })], props: [{ type: 'db', at: 'hands', look: 'vert' }] },
  'tricep-dip': { frames: [
    { hip: [-14, 42], t: 6, n: { to: [-20, 44] }, l: { to: [44, 6], bend: 1 } },
    { hip: [-12, 24], t: 6, n: { to: [-20, 44], bend: -1 }, l: { to: [44, 6], bend: 1 } }],
    props: [{ type: 'bench', from: -62, to: -15, top: 44 }] },
  'overhead-ext': { frames: [S({ n: [174, 178] }), S({ n: [172, 20] })], props: [{ type: 'db', at: 'hand', look: 'vert' }] },
  kickback: { frames: [
    { hip: [0, 62], t: 68, n: [-110, 0], l: { to: [8, 4] } },
    { hip: [0, 62], t: 68, n: [-110, -112], l: { to: [8, 4] } }], props: [{ type: 'db', at: 'hand', look: 'end' }] },
  'db-row': { frames: [
    { hip: [-10, 73], t: 88, n: [0, 0], f: { to: [38, 42] }, l: { to: [-2, 4] }, r: { to: [-42, 42], bend: 1, foot: -90 } },
    { hip: [-10, 73], t: 88, n: [-120, 0], f: { to: [38, 42] }, l: { to: [-2, 4] }, r: { to: [-42, 42], bend: 1, foot: -90 } }],
    props: [{ type: 'bench', from: -52, to: 46, top: 40, back: true }, { type: 'db', at: 'hand', look: 'end' }] },
  'bent-row': { frames: [
    { hip: [0, 62], t: 65, n: [0, 0], l: { to: [8, 4] } },
    { hip: [0, 62], t: 65, n: [-115, 0], l: { to: [8, 4] } }], props: [{ type: 'plate', at: 'hand' }] },
  'lat-pulldown': { frames: [
    F({ hip: [0, 48], n: { to: [32, 146], bend: 1 }, l: [8, 0, 90, 0.35, 1] }),
    F({ hip: [0, 48], n: { to: [26, 106], bend: 1 }, l: [8, 0, 90, 0.35, 1] })],
    props: [{ type: 'pulldown' }, { type: 'bench', from: -18, to: 18, top: 42 }] },
  'band-pull-apart': { frames: [F({ n: [90, 90, 0.3, 0.3] }), F({ n: [90, 90] })], props: [{ type: 'band' }] },
  superman: { frames: [
    { hip: [0, 8], t: 90, n: [97, 93], l: [-90, -90, -90] },
    { hip: [0, 9], t: 80, n: [102, 104], l: [-100, -102, -100] }], props: [{ type: 'mat' }] },
  shrug: { frames: [F({ n: [5, 4] }), F({ n: [5, 4], shrug: 8 })], props: [{ type: 'db', at: 'hands', look: 'end' }] },
  plank: { frames: [
    { hip: [-9, 18], t: 81, n: [0, 90], l: { to: [-72, 8], foot: 20 } },
    { hip: [-9, 20], t: 80, n: [0, 90], l: { to: [-72, 8], foot: 20 } }], props: [{ type: 'mat' }] },
  'side-plank': { frames: [
    { view: 'front', hip: [-9, 7], t: 66, n: [-4, 90, 1, 0.4], f: [150, 150], l: { to: [-72, 5] }, r: { to: [-73, 13] } },
    { view: 'front', hip: [-9, 19], t: 79, n: [-4, 90, 1, 0.4], f: [178, 178], l: { to: [-72, 5] }, r: { to: [-73, 13] } }], props: [{ type: 'mat' }] },
  crunch: { frames: [
    { hip: [0, 8], t: -90, n: { rel: [20, 160] }, l: { to: [40, 4], bend: 1 } },
    { hip: [0, 8], t: -55, n: { rel: [20, 160] }, l: { to: [40, 4], bend: 1 } }], props: [{ type: 'mat' }] },
  'dead-bug': { frames: [
    { hip: [0, 8], t: -90, n: [180, 180], l: [178, 90, 90] },
    { hip: [0, 8], t: -90, n: [-100, -100], f: [180, 180], l: [178, 90, 90], r: [98, 98, 90] },
    { hip: [0, 8], t: -90, n: [180, 180], l: [178, 90, 90] },
    { hip: [0, 8], t: -90, n: [180, 180], f: [-100, -100], l: [98, 98, 90], r: [178, 90, 90] }], props: [{ type: 'mat' }] },
  'russian-twist': { frames: [
    { view: 'front', hip: [0, 8], t: 0, n: { to: [30, 62] }, f: { to: [30, 62], bend: -1 }, l: [150, 10, 90, 0.6, 0.9], head: -8 },
    { view: 'front', hip: [0, 8], t: 0, n: { to: [-30, 62] }, f: { to: [-30, 62], bend: -1 }, l: [150, 10, 90, 0.6, 0.9], head: 8 }],
    props: [{ type: 'db', at: 'hand', look: 'end' }, { type: 'mat' }] },
  'bird-dog': { frames: [
    QUAD,
    { ...QUAD, n: [90, 90], r: [-90, -90, -90] },
    QUAD,
    { ...QUAD, f: [90, 90], n: [0, 0], l: [-90, -90, -90], r: [0, -90, -90] }], props: [{ type: 'mat' }] },
  squat: { frames: [S({ n: [90, 90] }), { hip: [-24, 38], t: 40, n: [90, 90], l: { to: [0, 4], bend: 1 } }] },
  'goblet-squat': { frames: [S({ n: { rel: [30, 165] } }), { hip: [-24, 38], t: 38, n: { rel: [30, 165] }, l: { to: [0, 4], bend: 1 } }], props: [{ type: 'db', at: 'hand', look: 'vert' }] },
  'bb-squat': { frames: [S({ n: { rel: [-40, 170] } }), { hip: [-26, 38], t: 38, n: { rel: [-40, 170] }, l: { to: [0, 4], bend: 1 } }], props: [{ type: 'plate', at: 'shoulder' }] },
  lunge: { frames: [
    S({ l: { to: [6, 4] }, r: { to: [-6, 4] } }),
    { hip: [0, 38], t: 0, n: [0, 0], l: { to: [34, 4], bend: 1 }, r: { to: [-34, 8], bend: 1, foot: 20 } }] },
  rdl: { frames: [S(), { hip: [-20, 64], t: 75, n: [0, 0], l: { to: [0, 4], bend: 1 } }], props: [{ type: 'db', at: 'hands', look: 'end' }] },
  deadlift: { frames: [{ hip: [-26, 30], t: 48, n: [0, 0], l: { to: [0, 4], bend: 1 } }, S()], props: [{ type: 'plate', at: 'hand' }] },
  'glute-bridge': { frames: [
    { hip: [0, 8], t: -90, n: [90, 90], l: { to: [36, 4], bend: 1 } },
    { hip: [0, 38], t: -124, n: [96, 96], l: { to: [36, 4], bend: 1 } }], props: [{ type: 'mat' }] },
  'hip-thrust': { frames: [
    { hip: [10, 6], t: -37, n: { to: [10, 12] }, l: { to: [55, 4], bend: 1 } },
    { hip: [30, 44], t: -90, n: { to: [30, 50] }, l: { to: [55, 4], bend: 1 } }],
    props: [{ type: 'bench', from: -62, to: -14, top: 38 }, { type: 'plate', at: 'hip' }] },
  'step-up': { frames: [
    { hip: [-10, 70], t: 8, n: [0, 0], l: { to: [22, 32], bend: 1 }, r: { to: [-10, 4] } },
    { hip: [22, 98], t: 2, n: [0, 0], l: { to: [24, 32], bend: 1 }, r: { to: [30, 32], bend: 1 } }],
    props: [{ type: 'box', from: 6, to: 52, top: 28 }] },
  'side-lunge': { frames: [
    F({ n: [30, -120], l: { to: [8, 4] } }),
    F({ hip: [22, 40], n: [30, -120], l: { to: [48, 4], bend: 1 }, r: { to: [-40, 4], bend: 1 } })] },
  'calf-raise': { frames: [S(), S({ hip: [0, 77], l: { to: [0, 11], foot: 40 } })] },
  'leg-curl': { frames: [
    { hip: [0, 36], t: 88, n: { to: [58, 30] }, l: [-90, -90, -90] },
    { hip: [0, 36], t: 88, n: { to: [58, 30] }, l: [-90, 165, 150] }],
    props: [{ type: 'bench', from: -50, to: 64, top: 30 }, { type: 'roller' }] },
  'kb-swing': { frames: [
    { hip: [-22, 60], t: 70, n: [-22, -22], l: { to: [0, 4], bend: 1 } },
    { hip: [0, 70], t: -4, n: [92, 92], l: { to: [0, 4] } }], props: [{ type: 'kb' }] },
  walk: { loop: true, period: 1.6, frames: [
    { hip: [0, 69], t: 3, n: [-25, -15], f: [25, 45], l: [25, 8, 95], r: [-22, -40, 60] },
    { hip: [0, 69], t: 3, n: [25, 45], f: [-25, -15], l: [-22, -40, 60], r: [25, 8, 95] }] },
  'jumping-jacks': { period: 1.2, frames: [F({ n: [8, 6] }), F({ hip: [0, 68], n: [168, 176], l: { to: [28, 4] } })] },
  'mountain-climber': { period: 1.2, frames: [
    { ...PRONE_UP, l: { to: [6, 14], bend: -1, foot: 60 }, r: { to: [-73, 8], foot: 20 } },
    { ...PRONE_UP, r: { to: [6, 14], bend: -1, foot: 60 }, l: { to: [-73, 8], foot: 20 } }] },
  'cat-cow': { period: 3.4, frames: [
    { ...QUAD, arch: 12, head: 150 },
    { ...QUAD, arch: -8, head: 50 }], props: [{ type: 'mat' }] }
};

export const hasDemo = id => !!DEMOS[id];

// ---------- drawing ----------

const pt = p => `${p[0].toFixed(1)} ${(-p[1]).toFixed(1)}`;
const seg = (a, b, cls) => `<path class="${cls}" d="M${pt(a)} L${pt(b)}"/>`;
const chain = (a, b, c, cls) => `<path class="${cls}" d="M${pt(a)} L${pt(b)} L${pt(c)}"/>`;

function dumbbell(p, look, angle = 0) {
  if (look === 'end') return `<g class="dm"><circle cx="${p[0]}" cy="${-p[1]}" r="5.5"/><circle class="dm-in" cx="${p[0]}" cy="${-p[1]}" r="2"/></g>`;
  const [w, h] = look === 'vert' ? [5, 16] : [16, 5];
  return `<g class="dm"><rect x="${p[0] - w / 2}" y="${-p[1] - h / 2}" width="${w}" height="${h}" rx="2"/></g>`;
}

function props(list, j, frame0Floor) {
  let back = '', front = '';
  for (const pr of list || []) {
    let s = '';
    const hands = [j.nArm[1], j.fArm[1]];
    if (pr.type === 'bench' || pr.type === 'box') {
      const x = pr.from, w = pr.to - pr.from, top = pr.top;
      s = pr.type === 'box'
        ? `<rect class="prop" x="${x}" y="${-top}" width="${w}" height="${top}" rx="3"/>`
        : `<rect class="prop" x="${x}" y="${-top}" width="${w}" height="6" rx="3"/><rect class="prop-leg" x="${x + 6}" y="${-top + 6}" width="5" height="${top - 6}"/><rect class="prop-leg" x="${x + w - 11}" y="${-top + 6}" width="5" height="${top - 6}"/>`;
      back += s; continue;
    }
    if (pr.type === 'benchTop') { back += `<rect class="prop soft" x="${j.hip[0] - 17}" y="${-(j.chest[1] + 16)}" width="34" height="${j.chest[1] - j.hip[1] + 26}" rx="6"/>`; continue; }
    if (pr.type === 'mat') { back += `<rect class="mat" x="-90" y="-2" width="180" height="3" rx="1.5"/>`; continue; }
    if (pr.type === 'pad') {
      const up = [j.chest[0] - j.hip[0], j.chest[1] - j.hip[1]];
      const n = Math.hypot(...up); const b = [-up[1] / n * -1, up[0] / n * -1];
      const behind = [up[1] / n, -up[0] / n].map(v => v * -1);
      const off = [-behind[0] * 8, -behind[1] * 8];
      back += `<path class="pad" d="M${pt(add(j.hip, off))} L${pt(add(add(j.chest, up, 0.25 / 1), off))}"/>`; continue;
    }
    if (pr.type === 'db') {
      if (pr.at === 'hands') s = dumbbell(hands[0], pr.look) + (j.front ? dumbbell(hands[1], pr.look) : '');
      else s = dumbbell(hands[0], pr.look);
    } else if (pr.type === 'plate') {
      const at = pr.at === 'shoulder' ? add(j.sN, [-4, 2]) : pr.at === 'hip' ? add(j.hip, [0, 9]) : hands[0];
      s = `<g class="plate"><circle cx="${at[0]}" cy="${-at[1]}" r="11"/><circle class="dm-in" cx="${at[0]}" cy="${-at[1]}" r="2.5"/></g>`;
    } else if (pr.type === 'cable') {
      s = `<path class="cable" d="M${pt(pr.from)} L${pt(hands[0])}"/><circle class="prop" cx="${pr.from[0]}" cy="${-pr.from[1]}" r="3"/>`;
    } else if (pr.type === 'band') {
      s = `<path class="band" d="M${pt(hands[1])} L${pt(hands[0])}"/>`;
    } else if (pr.type === 'pulldown') {
      const [a, b] = hands;
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      s = `<path class="cable" d="M${pt([mid[0], 175])} L${pt(mid)}"/><path class="bar" d="M${pt(add(b, [-9, 0]))} L${pt(add(a, [9, 0]))}"/>`;
    } else if (pr.type === 'kb') {
      const [e, h] = j.nArm;
      const d = [h[0] - e[0], h[1] - e[1]]; const n = Math.hypot(...d) || 1;
      const c = add(h, [d[0] / n, d[1] / n], 8);
      s = `<g class="dm"><circle cx="${c[0]}" cy="${-c[1]}" r="7"/></g>`;
    } else if (pr.type === 'roller') {
      const a = j.nLeg[1];
      s = `<g class="dm"><circle cx="${a[0] + 1}" cy="${-a[1] - 2}" r="5"/></g>`;
    }
    front += s;
  }
  return { back, front };
}

function draw(spec, k) {
  const fr = spec.frames;
  const n = fr.length;
  const pos = k * n;
  const i = ((Math.floor(pos) % n) + n) % n, f = pos - Math.floor(pos);
  const ease = spec.loop ? f : (1 - Math.cos(f * Math.PI)) / 2;
  const pose = n === 1 ? fr[0] : mix(fr[i], fr[(i + 1) % n], ease);
  const j = solve(pose);
  const pr = props(spec.props, j);
  const torso = j.front
    ? `<path class="body torso" d="M${pt(j.hN)} L${pt(j.hF)} L${pt(j.sF)} L${pt(j.sN)} Z"/>`
    : `<path class="body torso-line" d="M${pt(j.hip)} Q${pt(j.archCtrl)} ${pt(j.chest)}"/>`;
  const far = `<g class="far">${chain(j.sF, j.fArm[0], j.fArm[1], 'limb')}${chain(j.hF, j.fLeg[0], j.fLeg[1], 'limb')}${seg(j.fLeg[1], j.fToe, 'limb foot')}</g>`;
  const near = `${chain(j.hN, j.nLeg[0], j.nLeg[1], 'limb edge')}${chain(j.hN, j.nLeg[0], j.nLeg[1], 'limb')}${seg(j.nLeg[1], j.nToe, 'limb foot')}`;
  const arm = `${chain(j.sN, j.nArm[0], j.nArm[1], 'limb edge')}${chain(j.sN, j.nArm[0], j.nArm[1], 'limb')}`;
  const neck = seg(j.chest, add(j.chest, [(j.head[0] - j.chest[0]) * 0.4, (j.head[1] - j.chest[1]) * 0.4]), 'limb neck');
  return `${spec.top ? '' : '<path class="floor" d="M-200 0 L200 0"/>'}${pr.back}${j.front ? '' : far}${j.front ? far.replace('class="far"', 'class="far front"') : ''}${torso}${neck}<circle class="body head" cx="${j.head[0].toFixed(1)}" cy="${(-j.head[1]).toFixed(1)}" r="${L.head}"/>${near}${arm}${pr.front}`;
}

function bounds(spec) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let s = 0; s < 24; s++) {
    const pose = draw(spec, s / 24);
    for (const m of pose.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)|cx="(-?[\d.]+)" cy="(-?[\d.]+)" r="([\d.]+)"/g)) {
      if (m[1] != null) { const x = +m[1], y = +m[2]; if (Math.abs(x) > 190) continue; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      else { const x = +m[3], y = +m[4], r = +m[5]; x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r); }
    }
  }
  const pad = 10;
  y1 = Math.max(y1, 2);
  let w = x1 - x0 + pad * 2, h = y1 - y0 + pad * 2;
  // keep a steady shape so figures look the same size from one exercise to the next
  const W = Math.max(w, h * 1.25, 150), H = Math.max(h, W / 1.25);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const top = Math.min(cy - H / 2, y1 + pad - H);
  return `${(cx - W / 2).toFixed(1)} ${(y1 + pad - H).toFixed(1)} ${W.toFixed(1)} ${H.toFixed(1)}`;
}

const boxCache = {};

/** The demonstration figure for an exercise, or '' when there is none. */
export function demoSVG(id, label = '') {
  const spec = DEMOS[id];
  if (!spec) return '';
  boxCache[id] ||= bounds(spec);
  return `<svg class="demo" data-demo="${id}" viewBox="${boxCache[id]}" role="img" aria-label="${label || 'Exercise demonstration'}">${draw(spec, 0)}</svg>`;
}

/** Draw one exact moment (0..1) of a demonstration, for tests and still images. */
export function demoFrame(id, k) { return DEMOS[id] ? draw(DEMOS[id], k) : ''; }

let raf = null;
let paused = false;

/** Animate every demonstration on the page until it is removed. */
export function animateDemos() {
  if (raf) return;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reduce) paused = true;
  let last = 0;
  let start = null;
  const tick = now => {
    if (start == null) start = now;
    const svgs = document.querySelectorAll('svg.demo');
    if (!svgs.length) { raf = null; return; }
    if (now - last > 33) {
      last = now;
      for (const svg of svgs) {
        if (svg.dataset.paused === '1' || (paused && svg.dataset.paused !== '0')) continue;
        const spec = DEMOS[svg.dataset.demo];
        const period = (spec.period || 2.6) * spec.frames.length / 2;
        svg.innerHTML = draw(spec, ((now - start) / 1000 / period) % 1);
      }
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
}

export const motionReduced = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
