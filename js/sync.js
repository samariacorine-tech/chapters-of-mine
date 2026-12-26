// Sign-in and syncing. One notebook on every device signed in to the same account.
//
// Privacy: everything is encrypted on the device before it is sent (AES-GCM, 256-bit).
// The notebook key is random and is itself locked with a key made from the person's
// password (PBKDF2-SHA256), so the server only ever holds scrambled data. Firebase
// (Google) handles the account and stores the scrambled pieces, nothing more.
//
// Storage layout in Firestore, all under users/{uid}/ (rules allow only that user):
//   meta/key          the locked notebook key
//   items/{hash}      one document per setting, record or file description
//   chunks/{hash}_{n} file contents, in pieces under 1 MB
import * as store from './store.js';
import { FIREBASE } from './cloud-config.js';

const ROUNDS = 310000;
const CHUNK = 700 * 1024;
/** Settings that belong to one device and are never synced. */
const DEVICE_ONLY = new Set(['security', 'cloud', 'cloudState', 'installTipHidden', 'lastBackup', 'alertsShown', 'restoredAt', 'notebookStarted', 'backupSnooze']);

const emulator = ['localhost', '127.0.0.1'].includes(location.hostname) && localStorage.getItem('chapters:emulator') === '1';
const HOSTS = emulator
  ? { auth: 'http://127.0.0.1:9099/identitytoolkit.googleapis.com', token: 'http://127.0.0.1:9099/securetoken.googleapis.com', fs: 'http://127.0.0.1:8080' }
  : { auth: 'https://identitytoolkit.googleapis.com', token: 'https://securetoken.googleapis.com', fs: 'https://firestore.googleapis.com' };
const config = emulator ? { apiKey: 'emulator', projectId: 'demo-chapters' } : FIREBASE;

/** What the screens show. */
export const cloud = { available: !!(config && config.apiKey && config.projectId), signedIn: false, email: '', status: 'off', lastSync: null, message: '' };

let account = null;     // { uid, email, refresh, dek (base64) }
let syncState = null;   // { lastPull, outbox: {docId: {kind,id,t}}, versions: {docId: t}, full }
let dekKey = null;      // CryptoKey
let idToken = null;     // { token, exp }
const statusFns = new Set();
let remoteFn = () => {};

export const onStatus = fn => { statusFns.add(fn); return () => statusFns.delete(fn); };
export const onRemoteChanges = fn => { remoteFn = fn; };
const setStatus = (status, message = '') => { cloud.status = status; cloud.message = message; for (const fn of statusFns) fn(cloud); };

// ---------- bytes ----------
const enc = new TextEncoder();
const dec = new TextDecoder();
const b64 = bytes => { let s = ''; const a = new Uint8Array(bytes); for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode(...a.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const rand = n => crypto.getRandomValues(new Uint8Array(n));
const hex = buf => [...new Uint8Array(buf)].map(x => x.toString(16).padStart(2, '0')).join('');

async function docIdFor(kind, id) { return hex(await crypto.subtle.digest('SHA-256', enc.encode(`${kind}:${id}`))).slice(0, 40); }

async function kekFrom(password, salt, rounds = ROUNDS) {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: rounds, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const importDek = raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);

async function seal(bytes, aad) {
  const iv = rand(12);
  const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(aad) }, dekKey, bytes);
  return { iv, c: new Uint8Array(c) };
}
async function open(c, iv, aad) {
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(aad) }, dekKey, c));
}

// ---------- account service ----------

const ERRORS = {
  EMAIL_EXISTS: 'That email already has an account. Choose Sign In instead.',
  EMAIL_NOT_FOUND: 'The email or password is not right.',
  INVALID_PASSWORD: 'The email or password is not right.',
  INVALID_LOGIN_CREDENTIALS: 'The email or password is not right.',
  INVALID_EMAIL: 'Please check the email address.',
  MISSING_PASSWORD: 'Please enter your password.',
  TOO_MANY_ATTEMPTS_TRY_LATER: 'Too many tries. Please wait a few minutes and try again.',
  USER_DISABLED: 'This account has been turned off.',
  OPERATION_NOT_ALLOWED: 'Email sign-in is not turned on in Firebase yet (Authentication, Email/Password).',
  CONFIGURATION_NOT_FOUND: 'Sign-in is not set up in Firebase yet (Authentication, Get started).'
};
class CloudError extends Error { constructor(message, code) { super(message); this.code = code; } }

async function authCall(path, body, host = HOSTS.auth) {
  let res;
  try {
    res = await fetch(`${host}/v1/${path}?key=${encodeURIComponent(config.apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': host === HOSTS.token ? 'application/x-www-form-urlencoded' : 'application/json' },
      body: host === HOSTS.token ? new URLSearchParams(body) : JSON.stringify(body)
    });
  } catch { throw new CloudError('No internet connection right now.', 'OFFLINE'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const code = String(data.error?.message || 'UNKNOWN').split(' ')[0].split(':')[0];
    throw new CloudError(code.startsWith('WEAK_PASSWORD') ? 'Please use a longer password (at least 8 characters).' : (ERRORS[code] || `Sign-in problem (${code}).`), code);
  }
  return data;
}

async function token() {
  if (idToken && idToken.exp > Date.now() + 60000) return idToken.token;
  let r;
  try { r = await authCall('token', { grant_type: 'refresh_token', refresh_token: account.refresh }, HOSTS.token); }
  catch (err) {
    if (err.code !== 'OFFLINE') { cloud.needsSignIn = true; throw new CloudError('Please sign in again to keep syncing. Your password may have changed.', 'SIGNIN'); }
    throw err;
  }
  account.refresh = r.refresh_token;
  idToken = { token: r.id_token, exp: Date.now() + Number(r.expires_in) * 1000 };
  await saveAccount();
  return idToken.token;
}

const docBase = () => `${HOSTS.fs}/v1/projects/${config.projectId}/databases/(default)/documents`;
const userPath = () => `projects/${config.projectId}/databases/(default)/documents/users/${account.uid}`;

async function fs(method, url, body) {
  let res;
  try {
    res = await fetch(url, { method, headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  } catch (err) { if (err instanceof CloudError) throw err; throw new CloudError('No internet connection right now.', 'OFFLINE'); }
  if (res.status === 404 && method === 'GET') return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data.error?.message || res.statusText;
    if (res.status === 403) throw new CloudError('The online notebook refused this change. Check the Firestore Rules in Firebase.', 'DENIED');
    if (/database.*does not exist|NOT_FOUND/i.test(msg) && res.status === 404) throw new CloudError('The Firestore database is not set up in Firebase yet.', 'NO_DB');
    throw new CloudError(`Sync problem: ${msg}`, 'FS');
  }
  return data;
}

const commit = writes => fs('POST', `${docBase()}:commit`, { writes });

// ---------- local state ----------

async function saveAccount() { await store.quiet.set('cloud', account); }
async function saveState() { await store.quiet.set('cloudState', syncState); }
const freshState = () => ({ lastPull: null, outbox: {}, versions: {}, full: false });

export async function loadCloud() {
  if (!cloud.available) return cloud;
  account = await store.get('cloud', null);
  syncState = (await store.get('cloudState', null)) || freshState();
  if (account?.dek) {
    dekKey = await importDek(unb64(account.dek));
    cloud.signedIn = true;
    cloud.email = account.email;
    cloud.lastSync = syncState.lastSync || null;
    setStatus('idle');
  }
  store.onChange(noteChange);
  addEventListener('online', () => schedule(500));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) schedule(500); });
  setInterval(() => { if (!document.hidden) schedule(0); }, 60000);
  if (cloud.signedIn) schedule(800);
  return cloud;
}

function noteChange(c) {
  if (!cloud.signedIn) return;
  if (c.kind === 'all') { syncState.full = true; saveState(); schedule(1000); return; }
  if (c.kind === 'kv' && DEVICE_ONLY.has(c.id)) return;
  docIdFor(c.kind, c.id).then(docId => {
    syncState.outbox[docId] = { kind: c.kind, id: c.id, t: Date.now() };
    saveState();
    schedule(1500);
  });
}

async function markEverything({ settings = true } = {}) {
  const all = await store.exportAll();
  const t = Date.now();
  const add = async (kind, id) => { syncState.outbox[await docIdFor(kind, id)] = { kind, id, t }; };
  if (settings) for (const k of Object.keys(all.kv)) if (!DEVICE_ONLY.has(k)) await add('kv', k);
  for (const r of all.records) await add('r', r.id);
  for (const b of all.blobs) await add('b', b.id);
  await saveState();
}

// ---------- syncing ----------

let timer = null;
let running = null;
function schedule(ms) {
  if (!cloud.signedIn) return;
  clearTimeout(timer);
  timer = setTimeout(() => { syncNow().catch(() => {}); }, ms);
}

export async function syncNow() {
  if (!cloud.signedIn) return;
  if (running) return running;
  running = (async () => {
    setStatus('syncing');
    try {
      if (syncState.full) await fullReconcile();
      const changed = await pull();
      await push();
      syncState.lastSync = new Date().toISOString();
      cloud.lastSync = syncState.lastSync;
      await saveState();
      setStatus('idle');
      if (changed) remoteFn();
    } catch (err) {
      console.warn('Sync:', err.message);
      setStatus(err.code === 'OFFLINE' ? 'offline' : 'error', err.message);
    } finally { running = null; }
  })();
  return running;
}

async function encodeItem(docId, entry) {
  const { kind, id } = entry;
  let value = null;
  let blob = null;
  if (kind === 'kv') value = await store.get(id, undefined);
  else if (kind === 'r') value = await store.getRecord(id);
  else { const e = await store.getBlob(id); if (e) { const { blob: b, ...meta } = e; value = meta; blob = b; } }
  const name = `${userPath()}/items/${docId}`;
  const fields = { t: { integerValue: String(entry.t) } };
  const writes = [];
  if (value === null || value === undefined) {
    const sealed = await seal(enc.encode(JSON.stringify({ kind, id, deleted: true })), docId);
    Object.assign(fields, { d: { booleanValue: true }, c: { bytesValue: b64(sealed.c) }, v: { bytesValue: b64(sealed.iv) } });
  } else {
    let n = 0;
    if (blob) {
      const bytes = new Uint8Array(await blob.arrayBuffer());
      n = Math.max(1, Math.ceil(bytes.length / CHUNK));
      for (let i = 0; i < n; i++) {
        const part = await seal(bytes.subarray(i * CHUNK, (i + 1) * CHUNK), `${docId}#${i}`);
        writes.push({ update: { name: `${userPath()}/chunks/${docId}_${i}`, fields: { c: { bytesValue: b64(part.c) }, v: { bytesValue: b64(part.iv) } } } });
      }
    }
    const sealed = await seal(enc.encode(JSON.stringify({ kind, id, value })), docId);
    Object.assign(fields, { c: { bytesValue: b64(sealed.c) }, v: { bytesValue: b64(sealed.iv) }, n: { integerValue: String(n) } });
  }
  writes.push({ update: { name, fields }, updateTransforms: [{ fieldPath: 'u', setToServerValue: 'REQUEST_TIME' }] });
  return writes;
}

async function push() {
  const ids = Object.keys(syncState.outbox);
  let batch = [], size = 0, done = [];
  const flush = async () => {
    if (!batch.length) return;
    await commit(batch);
    for (const [docId, t] of done) {
      syncState.versions[docId] = t;
      if (syncState.outbox[docId]?.t === t) delete syncState.outbox[docId];
    }
    await saveState();
    batch = []; size = 0; done = [];
  };
  for (const docId of ids) {
    const entry = syncState.outbox[docId];
    const writes = await encodeItem(docId, entry);
    const bytes = JSON.stringify(writes).length;
    if (size + bytes > 6 * 1024 * 1024 || batch.length + writes.length > 400) await flush();
    batch.push(...writes); size += bytes; done.push([docId, entry.t]);
  }
  await flush();
}

const field = (doc, k) => doc.fields?.[k];
const intField = (doc, k) => Number(field(doc, k)?.integerValue || 0);

async function pull() {
  let changed = false;
  for (;;) {
    const where = syncState.lastPull
      ? { where: { fieldFilter: { field: { fieldPath: 'u' }, op: 'GREATER_THAN', value: { timestampValue: syncState.lastPull } } } }
      : {};
    const rows = await fs('POST', `${docBase()}/users/${account.uid}:runQuery`, {
      structuredQuery: { from: [{ collectionId: 'items' }], ...where, orderBy: [{ field: { fieldPath: 'u' }, direction: 'ASCENDING' }], limit: 200 }
    });
    const docs = (rows || []).map(r => r.document).filter(Boolean);
    for (const doc of docs) {
      const docId = doc.name.split('/').pop();
      const t = intField(doc, 't');
      const local = syncState.outbox[docId];
      if ((syncState.versions[docId] || 0) >= t || (local && local.t >= t)) { syncState.lastPull = field(doc, 'u').timestampValue; continue; }
      if (await applyDoc(docId, doc)) changed = true;
      syncState.versions[docId] = t;
      if (local) delete syncState.outbox[docId];
      syncState.lastPull = field(doc, 'u').timestampValue;
    }
    await saveState();
    if (docs.length < 200) break;
  }
  return changed;
}

async function applyDoc(docId, doc) {
  if (!field(doc, 'c')) return false;
  const plain = JSON.parse(dec.decode(await open(unb64(field(doc, 'c').bytesValue), unb64(field(doc, 'v').bytesValue), docId)));
  const { kind, id, value, deleted } = plain;
  if (deleted) {
    if (kind === 'kv') { if (!DEVICE_ONLY.has(id)) await store.quiet.deleteKey(id); }
    else if (kind === 'r') await store.quiet.deleteRecord(id);
    else await store.quiet.deleteBlob(id);
    return true;
  }
  if (kind === 'kv') { if (!DEVICE_ONLY.has(id)) await store.quiet.set(id, value); }
  else if (kind === 'r') await store.quiet.putRecord(value);
  else {
    const n = intField(doc, 'n');
    const parts = [];
    for (let i = 0; i < n; i++) {
      const c = await fs('GET', `${docBase()}/users/${account.uid}/chunks/${docId}_${i}`);
      if (!c) throw new CloudError('A photo or file is still uploading from another device. It will arrive on the next sync.', 'PARTIAL');
      parts.push(await open(unb64(field(c, 'c').bytesValue), unb64(field(c, 'v').bytesValue), `${docId}#${i}`));
    }
    await store.quiet.putBlobEntry({ ...value, blob: new Blob(parts, { type: value.type }) });
  }
  return true;
}

/** After a restore from a backup: the online notebook becomes exactly this device's notebook. */
async function fullReconcile() {
  const all = await store.exportAll();
  const keep = new Set();
  for (const k of Object.keys(all.kv)) if (!DEVICE_ONLY.has(k)) keep.add(await docIdFor('kv', k));
  for (const r of all.records) keep.add(await docIdFor('r', r.id));
  for (const b of all.blobs) keep.add(await docIdFor('b', b.id));
  let pageToken = '';
  const t = Date.now();
  const writes = [];
  do {
    const res = await fs('GET', `${docBase()}/users/${account.uid}/items?pageSize=300${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`);
    for (const d of res?.documents || []) {
      const docId = d.name.split('/').pop();
      if (keep.has(docId) || field(d, 'd')?.booleanValue || !field(d, 'c')) continue;
      const { kind, id } = JSON.parse(dec.decode(await open(unb64(field(d, 'c').bytesValue), unb64(field(d, 'v').bytesValue), docId)));
      const sealed = await seal(enc.encode(JSON.stringify({ kind, id, deleted: true })), docId);
      writes.push({ update: { name: `${userPath()}/items/${docId}`, fields: { t: { integerValue: String(t) }, d: { booleanValue: true }, c: { bytesValue: b64(sealed.c) }, v: { bytesValue: b64(sealed.iv) } } }, updateTransforms: [{ fieldPath: 'u', setToServerValue: 'REQUEST_TIME' }] });
      syncState.versions[docId] = t;
    }
    pageToken = res?.nextPageToken || '';
  } while (pageToken);
  for (let i = 0; i < writes.length; i += 300) await commit(writes.slice(i, i + 300));
  syncState.full = false;
  await markEverything();
}

// ---------- signing in and out ----------

function startSession(r, email) {
  account = { uid: r.localId, email, refresh: r.refreshToken, dek: null };
  idToken = { token: r.idToken, exp: Date.now() + Number(r.expiresIn || 3600) * 1000 };
}

async function writeKey(password, rawDek) {
  const salt = rand(16);
  const kek = await kekFrom(password, salt);
  const iv = rand(12);
  const w = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, kek, rawDek));
  await commit([{ update: { name: `${userPath()}/meta/key`, fields: { s: { bytesValue: b64(salt) }, v: { bytesValue: b64(iv) }, w: { bytesValue: b64(w) }, r: { integerValue: String(ROUNDS) } } } }]);
}

async function readKey(password) {
  const doc = await fs('GET', `${docBase()}/users/${account.uid}/meta/key`);
  if (!doc) return null;
  const kek = await kekFrom(password, unb64(field(doc, 's').bytesValue), intField(doc, 'r') || ROUNDS);
  try { return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(field(doc, 'v').bytesValue) }, kek, unb64(field(doc, 'w').bytesValue))); }
  catch { return false; }
}

async function finishSignIn(rawDek) {
  account.dek = b64(rawDek);
  dekKey = await importDek(rawDek);
  syncState = freshState();
  await saveAccount();
  cloud.signedIn = true;
  cloud.email = account.email;
}

/** Does this device hold a notebook of its own (more than the starting categories)? */
export async function deviceHasOwnData() {
  const all = await store.exportAll();
  return all.records.some(r => r.type !== 'category') || all.blobs.length > 0;
}

/** Makes a new account and puts this device's notebook online. */
export async function createAccount(email, password) {
  const r = await authCall('accounts:signUp', { email, password, returnSecureToken: true });
  startSession(r, email);
  const raw = rand(32);
  await writeKey(password, raw);
  await finishSignIn(raw);
  await markEverything();
  setStatus('idle');
  await syncNow();
  return cloud;
}

/**
 * Signs in to an existing account. `mode` is 'combine' (keep this device's entries too)
 * or 'replace' (use only the online notebook). Without a mode, a device with its own
 * entries returns { choose: true } so the person can decide.
 */
export async function signIn(email, password, { mode = null, oldPassword = '' } = {}) {
  const before = await store.get('cloud', null);
  const r = await authCall('accounts:signInWithPassword', { email, password, returnSecureToken: true });
  startSession(r, email);
  let raw = await readKey(password);
  if (before?.dek && before.uid === account.uid) {
    // Signing in again on a device that was already signed in: carry on where it left off.
    if (raw === false) await writeKey(password, unb64(before.dek)); // password was reset by email
    account.dek = before.dek;
    dekKey = await importDek(unb64(before.dek));
    await saveAccount();
    cloud.signedIn = true; cloud.email = email; cloud.needsSignIn = false;
    setStatus('idle');
    await syncNow();
    return cloud;
  }
  if (false) {
    // The password was reset by email; this device still holds the notebook key.
    raw = unb64(before.dek);
    await writeKey(password, raw);
  }
  if (raw === false && oldPassword) {
    raw = await readKey(oldPassword);
    if (raw) await writeKey(password, raw); // password was reset: lock the key with the new one
    else throw new CloudError('That old password does not open your online notebook.', 'OLD_WRONG');
  }
  if (raw === false) throw new CloudError('Your online notebook is locked with an earlier password. Enter that old password to open it.', 'NEEDS_OLD');
  const fresh = raw === null; // account exists but has no notebook yet
  if (!fresh && !mode && await deviceHasOwnData()) return { choose: true };
  if (fresh) raw = rand(32), await writeKey(password, raw);
  await finishSignIn(raw);
  // Combining keeps the online settings (name, theme and so on) and adds this device's entries.
  if (fresh) await markEverything();
  else if (mode === 'combine') await markEverything({ settings: false });
  if (!fresh && mode !== 'combine') await clearNotebook();
  setStatus('idle');
  await syncNow();
  remoteFn();
  return cloud;
}

/** Empties this device's notebook (not the device lock or sign-in). */
async function clearNotebook() {
  const all = await store.exportAll();
  for (const k of Object.keys(all.kv)) if (!DEVICE_ONLY.has(k)) await store.quiet.deleteKey(k);
  for (const r of all.records) await store.quiet.deleteRecord(r.id);
  for (const b of all.blobs) await store.quiet.deleteBlob(b.id);
}

export async function signOut({ removeLocal = false } = {}) {
  if (cloud.signedIn && !removeLocal) { try { await syncNow(); } catch { /* keep going */ } }
  clearTimeout(timer);
  account = null; dekKey = null; idToken = null; syncState = freshState();
  await store.quiet.deleteKey('cloud');
  await store.quiet.deleteKey('cloudState');
  if (removeLocal) await clearNotebook();
  cloud.signedIn = false; cloud.email = ''; cloud.lastSync = null;
  setStatus('off');
  remoteFn();
}

export async function changePassword(current, next) {
  await authCall('accounts:signInWithPassword', { email: account.email, password: current, returnSecureToken: true });
  const r = await authCall('accounts:update', { idToken: await token(), password: next, returnSecureToken: true });
  account.refresh = r.refreshToken;
  idToken = { token: r.idToken, exp: Date.now() + Number(r.expiresIn || 3600) * 1000 };
  await writeKey(next, unb64(account.dek));
  await saveAccount();
}

export async function sendPasswordReset(email) {
  await authCall('accounts:sendOobCode', { requestType: 'PASSWORD_RESET', email });
}
