// On-device storage. Everything is kept in this browser's own database on this device
// (IndexedDB). Nothing is sent anywhere.
//
// Three stores:
//   kv       small settings, keyed by name (prefs, featured study, and so on)
//   records  every personal record (events, categories, and later journal entries),
//            each with an id and a type
//   blobs    attachment files (photos, PDFs), keyed by id

const DB_NAME = 'chapters-of-mine';
const DB_VERSION = 2;
const LS_PREFIX = 'chapters:';
const STORES = ['kv', 'records', 'blobs'];

let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in self)) { reject(new Error('IndexedDB unavailable')); return; }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      if (!db.objectStoreNames.contains('records')) {
        const records = db.createObjectStore('records', { keyPath: 'id' });
        records.createIndex('type', 'type', { unique: false });
      }
      if (!db.objectStoreNames.contains('blobs')) db.createObjectStore('blobs');
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('Database blocked'));
  }).catch(err => {
    console.warn('Falling back to localStorage:', err);
    return null;
  });
  return dbPromise;
}

/** Runs `fn(stores)` in one transaction and resolves with its result once it is safely written. */
function tx(db, names, mode, fn) {
  return new Promise((resolve, reject) => {
    const t = db.transaction(names, mode);
    const stores = Object.fromEntries(names.map(n => [n, t.objectStore(n)]));
    let result;
    Promise.resolve(fn(stores, t)).then(r => { result = r; }, err => { try { t.abort(); } catch { /* already done */ } reject(err); });
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('Save was cancelled'));
  });
}

const req = r => new Promise((resolve, reject) => {
  r.onsuccess = () => resolve(r.result);
  r.onerror = () => reject(r.error);
});

// ---------- Settings (kv) ----------

export async function get(key, fallback = null) {
  const db = await openDB();
  try {
    if (db) {
      const value = await tx(db, ['kv'], 'readonly', s => req(s.kv.get(key)));
      return value === undefined ? fallback : value;
    }
    const raw = localStorage.getItem(LS_PREFIX + key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch (err) {
    console.warn('Could not read', key, err);
    return fallback;
  }
}

async function setRaw(key, value) {
  const db = await openDB();
  try {
    if (db) await tx(db, ['kv'], 'readwrite', s => s.kv.put(value, key));
    else localStorage.setItem(LS_PREFIX + key, JSON.stringify(value));
    return true;
  } catch (err) {
    console.warn('Could not save', key, err);
    return false;
  }
}

// ---------- Records ----------

const lsRecords = () => JSON.parse(localStorage.getItem(LS_PREFIX + 'records') || '{}');
const lsSaveRecords = map => localStorage.setItem(LS_PREFIX + 'records', JSON.stringify(map));

/** Every record of one type. */
export async function records(type) {
  const db = await openDB();
  if (db) return tx(db, ['records'], 'readonly', s => req(s.records.index('type').getAll(type)));
  return Object.values(lsRecords()).filter(r => r.type === type);
}

/** Saves a record. Throws if it could not be written, so callers can tell the person. */
async function putRecordRaw(record) {
  if (!record?.id || !record.type) throw new Error('A record needs an id and a type');
  const db = await openDB();
  if (db) { await tx(db, ['records'], 'readwrite', s => s.records.put(record)); return record; }
  const map = lsRecords(); map[record.id] = record; lsSaveRecords(map);
  return record;
}

async function deleteRecordRaw(id) {
  const db = await openDB();
  if (db) return tx(db, ['records'], 'readwrite', s => s.records.delete(id));
  const map = lsRecords(); delete map[id]; lsSaveRecords(map);
}

// ---------- Attachment files ----------

export const filesSupported = async () => !!(await openDB());

/** Stores a file. `file` is a Blob or File. Returns the saved descriptor (without the bytes). */
async function putBlobRaw(id, file) {
  const db = await openDB();
  if (!db) throw new Error('Attachments need the browser database, which is not available here.');
  const entry = { id, name: file.name || 'Attachment', type: file.type || 'application/octet-stream', size: file.size, added: new Date().toISOString(), blob: file };
  await tx(db, ['blobs'], 'readwrite', s => s.blobs.put(entry, id));
  const { blob, ...info } = entry;
  return info;
}

export async function getBlob(id) {
  const db = await openDB();
  if (!db) return null;
  return (await tx(db, ['blobs'], 'readonly', s => req(s.blobs.get(id)))) || null;
}

async function deleteBlobRaw(id) {
  const db = await openDB();
  if (db) await tx(db, ['blobs'], 'readwrite', s => s.blobs.delete(id));
}

// ---------- Whole-database export and import (backups) ----------

/** Everything on this device: settings, records and files. */
/** Settings that stay on this device and are never put in a backup. */
const LOCAL_ONLY = ['security', 'cloud', 'cloudState'];

export async function exportAll() {
  const db = await openDB();
  if (!db) {
    const kv = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k.startsWith(LS_PREFIX) && k !== LS_PREFIX + 'records' && !LOCAL_ONLY.includes(k.slice(LS_PREFIX.length))) kv[k.slice(LS_PREFIX.length)] = JSON.parse(localStorage.getItem(k));
    }
    return { kv, records: Object.values(lsRecords()), blobs: [] };
  }
  return tx(db, STORES, 'readonly', async s => {
    const [keys, values, recs, blobs] = await Promise.all([
      req(s.kv.getAllKeys()), req(s.kv.getAll()), req(s.records.getAll()), req(s.blobs.getAll())
    ]);
    const kv = {};
    keys.forEach((k, i) => { if (!LOCAL_ONLY.includes(k)) kv[k] = values[i]; });
    return { kv, records: recs, blobs };
  });
}

// ---------- Change notices (used by sync) ----------

const listeners = new Set();
/** `fn({ kind: 'kv'|'r'|'b'|'all', id, deleted })` runs after each saved change made in the app. */
export const onChange = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const notify = c => { for (const fn of listeners) { try { fn(c); } catch (err) { console.warn(err); } } };

export async function set(key, value) { const ok = await setRaw(key, value); if (ok) notify({ kind: 'kv', id: key }); return ok; }
export async function putRecord(record) { const r = await putRecordRaw(record); notify({ kind: 'r', id: record.id }); return r; }
export async function deleteRecord(id) { await deleteRecordRaw(id); notify({ kind: 'r', id, deleted: true }); }
export async function putBlob(id, file) { const r = await putBlobRaw(id, file); notify({ kind: 'b', id }); return r; }
export async function deleteBlob(id) { await deleteBlobRaw(id); notify({ kind: 'b', id, deleted: true }); }

/** The same writes without change notices, for copies that arrive from the cloud. */
export const quiet = {
  set: setRaw, putRecord: putRecordRaw,
  async deleteKey(key) { const db = await openDB(); if (db) await tx(db, ['kv'], 'readwrite', s => s.kv.delete(key)); else localStorage.removeItem(LS_PREFIX + key); }, deleteRecord: deleteRecordRaw, deleteBlob: deleteBlobRaw,
  /** Stores a blob entry exactly as it came (keeps its name, type and date). */
  async putBlobEntry(entry) { const db = await openDB(); if (db) await tx(db, ['blobs'], 'readwrite', s => s.blobs.put(entry, entry.id)); }
};

export async function getRecord(id) {
  const db = await openDB();
  if (db) return (await tx(db, ['records'], 'readonly', s => req(s.records.get(id)))) || null;
  return lsRecords()[id] || null;
}

/** Replaces everything on this device with `data`, in one step: it all goes in, or nothing changes. */
export async function importAll(data) {
  const db = await openDB();
  // The app lock belongs to this device: a backup never carries it and a restore keeps it.
  const kept = {};
  for (const k of LOCAL_ONLY) { kept[k] = await get(k, null); }
  data = { ...data, kv: { ...(data.kv || {}) } };
  for (const k of LOCAL_ONLY) { if (kept[k] !== null) data.kv[k] = kept[k]; else delete data.kv[k]; }
  if (!db) {
    for (const [k, v] of Object.entries(data.kv || {})) localStorage.setItem(LS_PREFIX + k, JSON.stringify(v));
    lsSaveRecords(Object.fromEntries((data.records || []).map(r => [r.id, r])));
    return;
  }
  await tx(db, STORES, 'readwrite', s => {
    s.kv.clear(); s.records.clear(); s.blobs.clear();
    for (const [k, v] of Object.entries(data.kv || {})) s.kv.put(v, k);
    for (const r of data.records || []) s.records.put(r);
    for (const b of data.blobs || []) s.blobs.put(b, b.id);
  });
  notify({ kind: 'all' });
}

/** Asks the browser to keep this app's storage even when space runs low. */
export async function requestPersistence() {
  try {
    if (navigator.storage?.persist) {
      const already = await navigator.storage.persisted();
      return already || await navigator.storage.persist();
    }
  } catch { /* not supported */ }
  return false;
}

/** True when this device already holds a notebook (any setting or record), false for a brand-new one. */
export async function hasAnyData() {
  const db = await openDB();
  if (!db) {
    for (let i = 0; i < localStorage.length; i++) if (localStorage.key(i)?.startsWith(LS_PREFIX)) return true;
    return false;
  }
  return tx(db, ['kv', 'records'], 'readonly', async s => {
    const [k, r] = await Promise.all([req(s.kv.count()), req(s.records.count())]);
    return k + r > 0;
  });
}

/** Erases every record, setting and file on this device. Used only by "Forgot passcode". */
export async function eraseEverything() {
  const db = await openDB();
  if (db) await tx(db, STORES, 'readwrite', s => { s.kv.clear(); s.records.clear(); s.blobs.clear(); });
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const k = localStorage.key(i);
    if (k && k.startsWith(LS_PREFIX)) localStorage.removeItem(k);
  }
}
