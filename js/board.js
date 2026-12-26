// Bulletin boards: photos, sticky notes, stickers and words pinned on a themed board.
// Each board is one record (type 'board'). Photos are kept as files (blobs), shrunk first
// so a board full of pictures stays light.
import * as store from './store.js';
import { uid } from './util.js';

/** The board is laid out on a fixed 1000 x 700 grid and scaled to fit the screen. */
export const BOARD_W = 1000;
export const BOARD_H = 700;

export const BACKGROUNDS = {
  creamGold: { name: 'Cream and Gold', light: true },
  cork: { name: 'Golden Cork', light: true },
  linen: { name: 'Ivory Linen', light: true },
  marble: { name: 'Cream Marble', light: true },
  blush: { name: 'Blush Silk', light: true },
  cheetah: { name: 'Cheetah', light: true },
  noir: { name: 'Noir and Gold', light: false },
  espresso: { name: 'Espresso Leather', light: false }
};

export const BORDERS = {
  gold: 'Gold Leaf',
  ornate: 'Ornate Gold',
  double: 'Double Line',
  pearls: 'Pearls',
  wood: 'Walnut Frame',
  cheetah: 'Cheetah Band',
  ribbon: 'Satin Ribbon',
  none: 'No Border'
};

export const PINS = { gold: 'Gold pin', pearl: 'Pearl pin', ruby: 'Ruby pin', tape: 'Washi tape', clip: 'Gold clip', none: 'No pin' };
export const NOTE_COLORS = { butter: '#F8E7A6', cream: '#FBF3E2', blush: '#F6D3D3', sage: '#D7E2C8', sky: '#D3E3EE', kraft: '#D9B98A' };
export const NOTE_FONTS = { script: 'Elegant italic', serif: 'Classic', sans: 'Simple' };
export const TEXT_COLORS = { gold: '#B08D47', ink: '#2B1E16', cream: '#FBF3E2', blush: '#C77B8B' };
export const FRAMES = { polaroid: 'Instant photo', plain: 'White edge', gold: 'Gold frame', none: 'No frame' };

export const boards = { list: [], loaded: false };

export async function loadBoards() {
  boards.list = (await store.records('board')).sort((a, b) => (b.updated || '').localeCompare(a.updated || ''));
  boards.loaded = true;
}

export function newBoard(name = 'My Vision Board') {
  return { id: uid(), type: 'board', name, background: 'creamGold', border: 'gold', pin: 'gold', items: [], created: new Date().toISOString() };
}

export async function saveBoard(b) {
  const record = { ...b, name: (b.name || '').trim() || 'Untitled Board', updated: new Date().toISOString() };
  await store.putRecord(record);
  // Keep the same object, so screens holding it keep editing the saved board.
  const existing = boards.list.find(x => x.id === b.id);
  if (existing) { if (existing !== b) Object.assign(existing, record); else b.updated = record.updated; return existing; }
  boards.list.unshift(record);
  return record;
}

export async function deleteBoard(id) {
  const b = boards.list.find(x => x.id === id);
  await store.deleteRecord(id);
  boards.list = boards.list.filter(x => x.id !== id);
  for (const it of b?.items || []) if (it.blobId) await store.deleteBlob(it.blobId).catch(() => {});
}

export async function duplicateBoard(id) {
  const b = boards.list.find(x => x.id === id);
  if (!b) return null;
  const copy = { ...structuredClone(b), id: uid(), name: `${b.name} (copy)`, created: new Date().toISOString() };
  for (const it of copy.items) {
    it.id = uid();
    if (it.blobId) {
      const entry = await store.getBlob(it.blobId);
      if (entry) { const nid = uid(); await store.putBlob(nid, entry.blob); it.blobId = nid; }
    }
  }
  return saveBoard(copy);
}

/** Shrinks a photo to at most `max` pixels on its long side and saves it. Returns { blobId, ratio }. */
export async function addPhoto(file, max = 1400) {
  let blob = file;
  let ratio = 1;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    ratio = bmp.height / bmp.width;
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    if (scale < 1 || file.size > 600 * 1024) {
      const c = document.createElement('canvas');
      c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85));
    }
    bmp.close?.();
  } catch { /* keep the original when the browser cannot read it */ }
  const id = uid();
  await store.putBlob(id, new File([blob], file.name || 'photo.jpg', { type: blob.type || file.type }));
  return { blobId: id, ratio };
}

/** A new item placed near the middle, a little scattered so pieces don't stack exactly. */
export function newItem(kind, extra = {}) {
  const jitter = () => Math.round((Math.random() - 0.5) * 120);
  const sizes = { photo: 230, note: 190, sticker: 110, text: 360 };
  const w = sizes[kind];
  const base = { id: uid(), kind, x: BOARD_W / 2 - w / 2 + jitter(), y: BOARD_H / 2 - 110 + jitter(), w, rot: Math.round((Math.random() - 0.5) * 8), z: Date.now() };
  if (kind === 'photo') return { ...base, frame: 'polaroid', caption: '', ratio: 1, ...extra };
  if (kind === 'note') return { ...base, text: '', color: 'butter', font: 'script', ...extra };
  if (kind === 'sticker') return { ...base, sticker: 'heart', pin: 'none', rot: 0, ...extra };
  return { ...base, text: 'Dream big', font: 'script', color: 'gold', pin: 'none', rot: 0, ...extra };
}
