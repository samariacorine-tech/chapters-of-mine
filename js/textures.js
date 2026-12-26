// Drawn textures: cheetah print, leather grain, linen and cover artwork.
// Drawn once on the device and reused, so they stay crisp and need no image files.
import { seeded } from './util.js';

const cache = new Map();

function canvas(w, h) {
  const c = document.createElement('canvas');
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  c.width = Math.round(w * ratio);
  c.height = Math.round(h * ratio);
  const ctx = c.getContext('2d');
  ctx.scale(ratio, ratio);
  return { c, ctx };
}

function memo(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}

function hexToRgba(hex, alpha) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(x => x + x).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

function ellipse(ctx, x, y, rx, ry, angle) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), angle, 0, Math.PI * 2);
  ctx.fill();
}

/** CSS layer for a tile, drawn at device resolution but shown at its true size. */
const layer = (url, size) => `url(${url}) 0 0 / ${size}px ${size}px repeat`;

/** A seamless cheetah tile: crisp, solid, slightly irregular spots on a golden coat. */
export function cheetahTile(base, spot, strength = 0.6, scale = 1, seed = 11) {
  const size = Math.round(300 * scale);
  const key = `cheetah2|${base}|${spot}|${strength.toFixed(2)}|${scale}|${seed}`;
  const url = memo(key, () => {
    const { c, ctx } = canvas(size, size);
    const rnd = seeded(seed);
    const wrap = fn => { for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) fn(dx, dy); };

    // Golden coat with soft lighter and darker patches, so it reads as fur, not a flat fill.
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 14; i++) {
      const x = rnd() * size, y = rnd() * size, r = (40 + rnd() * 70) * scale;
      const light = rnd() < 0.55;
      wrap((dx, dy) => {
        const g = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        g.addColorStop(0, light ? 'rgba(255,236,190,.16)' : 'rgba(90,50,15,.12)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
      });
    }

    // Spots: one crisp, slightly lumpy shape each, scattered on a jittered grid.
    const cell = 34 * scale;
    const cols = Math.round(size / cell);
    const rows = Math.round(size / (cell * 0.87));
    ctx.fillStyle = hexToRgba(spot, 0.72 + 0.28 * Math.min(1, strength));
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const cx = (col + (r % 2 ? 0.5 : 0)) * (size / cols) + (rnd() - 0.5) * 0.5 * cell;
        const cy = r * (size / rows) + (rnd() - 0.5) * 0.5 * cell;
        const rad = (0.17 + rnd() * 0.11) * cell * (rnd() < 0.12 ? 0.55 : 1);
        const stretch = 0.8 + rnd() * 0.35;
        const tilt = rnd() * Math.PI;
        const n = 8;
        const pts = [];
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2;
          const rr = rad * (0.82 + rnd() * 0.3);
          const px = Math.cos(a) * rr * stretch, py = Math.sin(a) * rr;
          pts.push([px * Math.cos(tilt) - py * Math.sin(tilt), px * Math.sin(tilt) + py * Math.cos(tilt)]);
        }
        wrap((dx, dy) => {
          ctx.beginPath();
          for (let k = 0; k <= n; k++) {
            const p0 = pts[k % n], p1 = pts[(k + 1) % n];
            const mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2;
            if (k === 0) ctx.moveTo(cx + dx + mx, cy + dy + my);
            else ctx.quadraticCurveTo(cx + dx + p0[0], cy + dy + p0[1], cx + dx + mx, cy + dy + my);
          }
          ctx.closePath();
          ctx.fill();
        });
      }
    }
    return c.toDataURL('image/png');
  });
  return layer(url, size);
}

/** Fine speckled grain, as on leather or paper. */
export function grainTile(color, alpha = 0.15, density = 1, seed = 3) {
  const size = 220;
  const key = `grain|${color}|${alpha}|${density}|${seed}`;
  const url = memo(key, () => {
    const { c, ctx } = canvas(size, size);
    const rnd = seeded(seed);
    const count = Math.round(size * size / 70 * density);
    for (let i = 0; i < count; i++) {
      ctx.fillStyle = hexToRgba(color, alpha * (0.25 + rnd() * 0.75));
      const w = 0.6 + rnd() * 1.6;
      ellipse(ctx, rnd() * size, rnd() * size, w / 2, w * 0.35, rnd() * Math.PI);
    }
    return c.toDataURL('image/png');
  });
  return layer(url, size);
}

/** Woven linen. */
export function linenTile(color, alpha = 0.08) {
  const size = 60;
  const key = `linen|${color}|${alpha}`;
  const url = memo(key, () => {
    const { c, ctx } = canvas(size, size);
    ctx.strokeStyle = hexToRgba(color, alpha);
    ctx.lineWidth = 0.6;
    for (let i = 0; i <= size; i += 3) {
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
    }
    return c.toDataURL('image/png');
  });
  return layer(url, size);
}

/** CSS background for a binder cover material. */
export function coverBackground(style, strength = 0.6) {
  switch (style) {
    case 'cheetahLeather':
      return `linear-gradient(rgba(40,26,16,.22), rgba(30,20,14,.55)), ${cheetahTile('#CF9B57', '#1C130C', strength, 0.9, 21)}`;
    case 'espressoLeather':
      return `${grainTile('#000000', 0.22, 1, 5)}, linear-gradient(#6B4A33, #3B2A20)`;
    case 'ivoryLinen':
      return `${linenTile('#8C7357', 0.09)}, linear-gradient(#F6EFE2, #E6DAC5)`;
    case 'blackLeather':
      return `${grainTile('#FFFFFF', 0.06, 1, 9)}, linear-gradient(#2B2927, #0E0D0C)`;
    case 'blushVelvet':
      return `${grainTile('#FFFFFF', 0.14, 0.6, 13)}, linear-gradient(#E6C2BB, #C99A93)`;
    case 'slateCloth':
      return `${linenTile('#000000', 0.1)}, linear-gradient(#5A5C61, #2E3034)`;
    default:
      return 'none';
  }
}

/** CSS background for the desk behind the binder. */
export function deskBackground(kind, palette, strength = 0.6) {
  switch (kind) {
    case 'leather':
      return `${grainTile('#000000', 0.2, 1, 31)}, linear-gradient(135deg, ${palette.canvas}, ${palette.canvasDeep})`;
    case 'cheetah':
      return `linear-gradient(${hexToRgba(palette.canvasDeep, 0.3)}, ${hexToRgba(palette.canvasDeep, 0.3)}), ${cheetahTile(palette.spotBase, palette.spotDark, strength, 1.15, 4)}`;
    case 'linen':
      return `${linenTile(palette.canvasDeep, 0.25)}, ${palette.canvas}`;
    default:
      return `linear-gradient(${palette.canvas}, ${palette.canvasDeep})`;
  }
}

export const paperGrain = ink => grainTile(ink, 0.05, 0.8, 21);

// ---------- Featured study artwork ----------

export const ARTWORKS = {
  cheetahLeather: { name: 'Cheetah Leather', light: false },
  espressoLeather: { name: 'Espresso Leather', light: false },
  gildedSunrise: { name: 'Gilded Sunrise', light: true },
  starlitNight: { name: 'Starlit Night', light: false },
  oliveGrove: { name: 'Olive Grove', light: false },
  ivoryLinen: { name: 'Ivory Linen', light: true },
  blushVelvet: { name: 'Blush Velvet', light: true },
  blackLeather: { name: 'Black Leather', light: false }
};

export function artworkBackground(name, strength = 0.6) {
  if (COVER_ARTS.has(name)) return coverBackground(name, strength);
  const url = memo(`art|${name}`, () => drawArtwork(name));
  return `url(${url}) center / cover no-repeat`;
}

const COVER_ARTS = new Set(['cheetahLeather', 'espressoLeather', 'ivoryLinen', 'blushVelvet', 'blackLeather']);

function drawArtwork(name) {
  const w = 900, h = 560;
  const { c, ctx } = canvas(w, h);
  if (name === 'gildedSunrise') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#F7E7CC'); g.addColorStop(0.55, '#EBC79A'); g.addColorStop(1, '#D9A27A');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    const sx = w * 0.78, sy = h * 0.72;
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      ctx.strokeStyle = `rgba(255,246,224,${i % 2 ? 0.14 : 0.32})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(a) * w, sy + Math.sin(a) * w); ctx.stroke();
    }
    const r = h * 0.22;
    const sun = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
    sun.addColorStop(0, '#FFF3D6'); sun.addColorStop(1, 'rgba(232,184,106,.9)');
    ctx.fillStyle = sun; ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(185,138,94,.55)';
    ctx.beginPath(); ctx.moveTo(0, h * 0.82); ctx.quadraticCurveTo(w * 0.5, h * 0.66, w, h * 0.8); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fill();
  } else if (name === 'starlitNight') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#1B1B33'); g.addColorStop(0.6, '#2E2140'); g.addColorStop(1, '#3E2A2E');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    const rnd = seeded(77);
    for (let i = 0; i < 520; i++) {
      ctx.fillStyle = `rgba(246,231,193,${0.3 + rnd() * 0.65})`;
      const s = 0.4 + rnd() * 1.4;
      ctx.beginPath(); ctx.arc(rnd() * w, rnd() * h, s, 0, Math.PI * 2); ctx.fill();
    }
    const x = w * 0.8, y = h * 0.22;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, 40);
    glow.addColorStop(0, 'rgba(246,231,193,.6)'); glow.addColorStop(1, 'rgba(246,231,193,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, 40, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFF3D6';
    ctx.beginPath(); ctx.moveTo(x, y - 20); ctx.lineTo(x + 3.5, y); ctx.lineTo(x, y + 20); ctx.lineTo(x - 3.5, y); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 15, y); ctx.lineTo(x, y + 3); ctx.lineTo(x + 15, y); ctx.lineTo(x, y - 3); ctx.fill();
  } else if (name === 'oliveGrove') {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#7D8466'); g.addColorStop(1, '#4E5640');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    const quad = (a, cpt, b, t) => {
      const u = 1 - t;
      return [u * u * a[0] + 2 * u * t * cpt[0] + t * t * b[0], u * u * a[1] + 2 * u * t * cpt[1] + t * t * b[1]];
    };
    for (const [off, sc] of [[0, 1], [0.32, 0.75]]) {
      const a = [w * (0.38 + off), h * 1.05], b = [w * 1.02, h * (0.05 + off * 0.6)], cp = [w * (0.72 + off * 0.2), h * 0.75];
      ctx.strokeStyle = 'rgba(217,196,143,.75)'; ctx.lineWidth = 2 * sc;
      ctx.beginPath(); ctx.moveTo(...a); ctx.quadraticCurveTo(...cp, ...b); ctx.stroke();
      for (let s = 1; s < 15; s++) {
        const t = s / 15;
        const p = quad(a, cp, b, t), n = quad(a, cp, b, Math.min(1, t + 0.01));
        const tan = Math.atan2(n[1] - p[1], n[0] - p[0]);
        for (const side of [-1, 1]) {
          const ang = tan + side * 0.75, len = 34 * sc;
          ctx.fillStyle = s % 2 ? 'rgba(168,174,130,.88)' : 'rgba(201,197,154,.88)';
          ellipse(ctx, p[0] + Math.cos(ang) * len * 0.55, p[1] + Math.sin(ang) * len * 0.55, len / 2, len * 0.16, ang);
        }
      }
    }
  }
  return c.toDataURL('image/jpeg', 0.88);
}
