// On-device storage. Everything is kept in this browser's own database on this device
// (IndexedDB). Nothing is sent anywhere. Phase 2 adds more stores for records.

const DB_NAME = 'chapters-of-mine';
const DB_VERSION = 1;
const LS_PREFIX = 'chapters:';

let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in self)) { reject(new Error('IndexedDB unavailable')); return; }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('Database blocked'));
  }).catch(err => {
    console.warn('Falling back to localStorage:', err);
    return null;
  });
  return dbPromise;
}

function tx(db, mode, fn) {
  return new Promise((resolve, reject) => {
    const t = db.transaction('kv', mode);
    const store = t.objectStore('kv');
    let result;
    Promise.resolve(fn(store)).then(r => { result = r; });
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

function reqToPromise(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function get(key, fallback = null) {
  const db = await openDB();
  try {
    if (db) {
      const value = await tx(db, 'readonly', s => reqToPromise(s.get(key)));
      return value === undefined ? fallback : value;
    }
    const raw = localStorage.getItem(LS_PREFIX + key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch (err) {
    console.warn('Could not read', key, err);
    return fallback;
  }
}

export async function set(key, value) {
  const db = await openDB();
  try {
    if (db) {
      await tx(db, 'readwrite', s => s.put(value, key));
    } else {
      localStorage.setItem(LS_PREFIX + key, JSON.stringify(value));
    }
    return true;
  } catch (err) {
    console.warn('Could not save', key, err);
    return false;
  }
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
