// Backups: one file holding every setting, record and attachment on this device.
// A backup can be locked with a password (AES-GCM, key from PBKDF2-SHA256), so the
// file is unreadable without it. The password itself is never saved anywhere.
import * as store from './store.js';
import { localISODate } from './util.js';

const FORMAT = 'chapters-of-mine-backup';
const VERSION = 1;
const ROUNDS = 310000;

// ---------- encoding helpers ----------

function toBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function fromBase64(b64) {
  const s = atob(b64);
  const bytes = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
  return bytes;
}

async function keyFrom(password, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ROUNDS, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

// ---------- making a backup ----------

/** Summary counts for a set of data, shown before saving or restoring. */
export function summarize(data) {
  const count = type => (data.records || []).filter(r => r.type === type).length;
  return {
    events: count('event'),
    categories: count('category'),
    files: (data.blobs || []).length,
    entries: count('journal'),
    folders: count('folder'),
    meals: count('meal'),
    periods: count('period'),
    wellnessDays: count('wellness'),
    routines: count('routine'),
    workouts: count('workout'),
    exercises: count('exercise'),
    prayers: count('prayer'),
    todos: count('todo'),
    listItems: count('listitem'),
    paychecks: count('paycheck'),
    boards: count('board'),
    studies: (data.kv?.featuredStudyPast?.length || 0) + (data.kv?.featuredStudy ? 1 : 0)
  };
}

/** Builds the backup file. Returns { file, summary }. */
export async function createBackup(password = '') {
  const data = await store.exportAll();
  const blobs = [];
  for (const b of data.blobs) {
    blobs.push({ id: b.id, name: b.name, type: b.type, size: b.size, added: b.added, data: toBase64(await b.blob.arrayBuffer()) });
  }
  const payload = JSON.stringify({ kv: data.kv, records: data.records, blobs });
  const created = new Date().toISOString();
  let body;
  if (password) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await keyFrom(password, salt);
    const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(payload));
    body = { format: FORMAT, version: VERSION, created, locked: true, kdf: { name: 'PBKDF2-SHA256', rounds: ROUNDS, salt: toBase64(salt) }, iv: toBase64(iv), data: toBase64(cipher) };
  } else {
    body = { format: FORMAT, version: VERSION, created, locked: false, data: JSON.parse(payload) };
  }
  const name = `Chapters-of-Mine-Backup-${localISODate()}.chapters`;
  const file = new File([JSON.stringify(body)], name, { type: 'application/json' });
  await store.set('lastBackup', created);
  return { file, summary: summarize(data) };
}

// ---------- restoring ----------

/** Reads a backup file. Returns { locked, created, open(password) } or throws a friendly error. */
export async function readBackup(file) {
  let body;
  try { body = JSON.parse(await file.text()); } catch { throw new Error('This file is not a Chapters of Mine backup.'); }
  if (body?.format !== FORMAT || !body.data) throw new Error('This file is not a Chapters of Mine backup.');
  if (body.version > VERSION) throw new Error('This backup was made by a newer version of the app. Open the app online once to update it, then try again.');
  return {
    locked: !!body.locked,
    created: body.created ? new Date(body.created) : null,
    async open(password = '') {
      let data = body.data;
      if (body.locked) {
        try {
          const key = await keyFrom(password, fromBase64(body.kdf.salt));
          const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(body.iv) }, key, fromBase64(body.data));
          data = JSON.parse(new TextDecoder().decode(plain));
        } catch {
          throw new Error('That password does not open this backup.');
        }
      }
      return { data, summary: summarize(data) };
    }
  };
}

/** Replaces everything on this device with the backup's contents. */
export async function restore(data) {
  const blobs = (data.blobs || []).map(b => ({
    id: b.id, name: b.name, type: b.type, size: b.size, added: b.added,
    blob: new Blob([fromBase64(b.data)], { type: b.type })
  }));
  await store.importAll({ kv: data.kv || {}, records: data.records || [], blobs });
}

// ---------- saving a file out of the app ----------

const isAppleTouch = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/**
 * Hands a file to the person: the share sheet on iPad and iPhone (Save to Files),
 * a normal download elsewhere. Must be called straight from a tap.
 */
export async function saveFile(file) {
  if (navigator.canShare?.({ files: [file] }) && isAppleTouch()) {
    try { await navigator.share({ files: [file], title: file.name }); return 'shared'; }
    catch (err) { if (err?.name === 'AbortError') return 'cancelled'; }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return 'downloaded';
}

/** Opens a calendar file so the device offers to add it to the Calendar app. */
export function openCalendarFile(text, name) {
  const file = new File([text], name, { type: 'text/calendar' });
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  if (!isAppleTouch()) a.download = name;   // iPad and iPhone show "Add to Calendar" when opened directly
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
