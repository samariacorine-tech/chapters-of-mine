// Stickers for the bulletin board, drawn in code (no outside images). Gold foil by default.
const GOLD = `<defs><linearGradient id="foil-ID" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F5E3A8"/><stop offset=".45" stop-color="#C9A24E"/><stop offset=".7" stop-color="#E9CF86"/><stop offset="1" stop-color="#9C7630"/></linearGradient></defs>`;
const F = 'fill="url(#foil-ID)" stroke="#7A5A22" stroke-width="1.2" stroke-linejoin="round"';

const SHAPES = {
  heart: { name: 'Heart', svg: `<path ${F} d="M50 86C20 64 8 48 8 32 8 19 18 10 30 10c9 0 16 5 20 12 4-7 11-12 20-12 12 0 22 9 22 22 0 16-12 32-42 54Z"/>` },
  star: { name: 'Star', svg: `<path ${F} d="m50 6 12.6 27.4 29.9 3.3-22.3 20.2 6.3 29.4L50 71.4 23.5 86.3l6.3-29.4L7.5 36.7l29.9-3.3Z"/>` },
  crown: { name: 'Crown', svg: `<path ${F} d="M12 74 8 28l22 18 20-30 20 30 22-18-4 46Z"/><rect ${F} x="12" y="76" width="76" height="10" rx="2"/><circle cx="50" cy="56" r="5" fill="#B3263A"/><circle cx="28" cy="60" r="3.5" fill="#F8F4EC"/><circle cx="72" cy="60" r="3.5" fill="#F8F4EC"/>` },
  sparkle: { name: 'Sparkle', svg: `<path ${F} d="M44 8c3 22 9 28 30 31-21 3-27 9-30 31-3-22-9-28-30-31 21-3 27-9 30-31Z"/><path ${F} d="M78 56c1.6 10 4.4 12.8 14 14.4-9.6 1.6-12.4 4.4-14 14.4-1.6-10-4.4-12.8-14-14.4 9.6-1.6 12.4-4.4 14-14.4Z"/>` },
  butterfly: { name: 'Butterfly', svg: `<path ${F} d="M48 50C40 28 26 14 14 16 4 18 6 36 18 44c-12 6-12 22-2 26 12 5 26-6 32-20Z"/><path ${F} d="M52 50c8-22 22-36 34-34 10 2 8 20-4 28 12 6 12 22 2 26-12 5-26-6-32-20Z"/><rect x="47" y="34" width="6" height="40" rx="3" fill="#5C4219"/><path d="M50 36c-4-10-10-14-14-14M50 36c4-10 10-14 14-14" stroke="#5C4219" stroke-width="2" fill="none" stroke-linecap="round"/>` },
  flower: { name: 'Flower', svg: `<g ${F}>${[0, 72, 144, 216, 288].map(a => `<ellipse cx="50" cy="28" rx="15" ry="22" transform="rotate(${a} 50 50)"/>`).join('')}</g><circle cx="50" cy="50" r="11" fill="#F8F4EC" stroke="#7A5A22" stroke-width="1.2"/>` },
  cross: { name: 'Cross', svg: `<path ${F} d="M42 8h16v24h20v16H58v44H42V48H22V32h20Z"/>` },
  dove: { name: 'Dove', svg: `<path ${F} d="M10 56c14 2 24-2 30-10 4-14 14-26 30-30-6 10-6 18 0 24 8-2 14 0 20 6-8 0-12 4-14 10-6 18-26 26-46 22l-12 12 2-16C14 70 10 64 10 56Z"/><circle cx="76" cy="44" r="2.2" fill="#5C4219"/>` },
  sun: { name: 'Sun', svg: `<g stroke="#9C7630" stroke-width="5" stroke-linecap="round">${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path d="M50 10v12" transform="rotate(${a} 50 50)"/>`).join('')}</g><circle ${F} cx="50" cy="50" r="22"/>` },
  moon: { name: 'Moon', svg: `<path ${F} d="M64 10A40 40 0 1 0 90 64 32 32 0 1 1 64 10Z"/><path ${F} d="m26 18 2.6 6 6.4.6-4.8 4.2 1.4 6.2L26 31.8 20.4 35l1.4-6.2-4.8-4.2 6.4-.6Z"/>` },
  bow: { name: 'Bow', svg: `<path ${F} d="M50 46C36 30 14 26 10 36s6 26 22 22c6-2 12-6 18-12Z"/><path ${F} d="M50 46c14-16 36-20 40-10s-6 26-22 22c-6-2-12-6-18-12Z"/><path ${F} d="M44 50 30 90l10-4 6 8 4-38Zm12 0 14 40-10-4-6 8-4-38Z"/><rect ${F} x="42" y="38" width="16" height="18" rx="6"/>` },
  diamond: { name: 'Diamond', svg: `<path ${F} d="M24 14h52l18 22-44 52L6 36Z"/><path d="M6 36h88M36 14l-8 22 22 52 22-52-8-22M28 36l22-22 22 22" fill="none" stroke="#7A5A22" stroke-width="1.2"/>` },
  lips: { name: 'Kiss', svg: `<path d="M8 50c10-12 22-22 32-22 4 0 7 2 10 4 3-2 6-4 10-4 10 0 22 10 32 22-14 16-28 24-42 24S22 66 8 50Z" fill="#B3263A" stroke="#7A1A28" stroke-width="1.2"/><path d="M8 50c20 4 64 4 84 0" stroke="#7A1A28" stroke-width="2" fill="none"/>` },
  coffee: { name: 'Coffee', svg: `<path ${F} d="M16 34h56v20c0 18-12 30-28 30S16 72 16 54Z"/><path d="M72 40h6c8 0 10 14 0 18h-7" stroke="#7A5A22" stroke-width="5" fill="none"/><path d="M34 12c-4 6 4 10 0 16M46 10c-4 6 4 10 0 16M58 12c-4 6 4 10 0 16" stroke="#9C7630" stroke-width="3" fill="none" stroke-linecap="round"/>` },
  plane: { name: 'Travel', svg: `<path ${F} d="M10 52 90 18 64 86 50 60Z"/><path d="M90 18 50 60l-4 22 10-14" stroke="#7A5A22" stroke-width="1.2" fill="#E9CF86"/>` },
  house: { name: 'Home', svg: `<path ${F} d="M50 10 90 44h-10v42H20V44H10Z"/><rect x="42" y="58" width="16" height="28" fill="#5C4219"/><rect x="26" y="52" width="10" height="10" fill="#F8F4EC" stroke="#7A5A22"/><rect x="64" y="52" width="10" height="10" fill="#F8F4EC" stroke="#7A5A22"/>` },
  ring: { name: 'Ring', svg: `<circle cx="50" cy="62" r="26" fill="none" stroke="url(#foil-ID)" stroke-width="9"/><circle cx="50" cy="62" r="26" fill="none" stroke="#7A5A22" stroke-width="1"/><path d="M38 30h24l8 8-20 14-20-14Z" fill="#E8F1F6" stroke="#6E8CA0" stroke-width="1.2"/>` },
  money: { name: 'Money', svg: `<rect ${F} x="8" y="26" width="84" height="48" rx="6"/><circle cx="50" cy="50" r="14" fill="none" stroke="#7A5A22" stroke-width="2"/><text x="50" y="57" font-size="20" text-anchor="middle" fill="#5C4219" font-family="Georgia, serif">$</text>` }
};

export const EMOJI = ['🌸', '🌷', '🌹', '🌿', '🍃', '🌻', '🦋', '🕊️', '💛', '🤍', '💖', '✨', '⭐', '🌙', '☀️', '🌈', '👑', '💍', '💎', '💄', '👠', '👜', '🎀', '🕯️', '📖', '✝️', '🙏', '☕', '🍓', '🥑', '🏋️‍♀️', '🧘‍♀️', '✈️', '🌴', '🏡', '🚗', '💰', '🎓', '💼', '📸', '🎵', '🐆'];

export const STICKERS = SHAPES;

let n = 0;
/** The sticker as an SVG or emoji. Keys look like 'heart' (drawn) or 'emo:🌸' (emoji). */
export function stickerHTML(key) {
  if (key?.startsWith('emo:')) return `<span class="emo" aria-hidden="true">${key.slice(4)}</span>`;
  const s = SHAPES[key] || SHAPES.heart;
  const id = `s${++n}`;
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${GOLD.replace('ID', id)}${s.svg.replaceAll('foil-ID', `foil-${id}`)}</svg>`;
}

export const stickerName = key => key?.startsWith('emo:') ? 'Emoji sticker' : (SHAPES[key]?.name || 'Sticker');
