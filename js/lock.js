// App lock: passcode (kept only as a PBKDF2-SHA256 hash), Face ID through the device's
// built-in authenticator (WebAuthn, checked here against the saved public key), auto-lock and wait times.
import * as store from './store.js';

const ROUNDS = 310000;
const KEY = 'security';
export const AUTO_LOCK = { 0: 'Immediately', 1: 'After 1 minute', 5: 'After 5 minutes', 15: 'After 15 minutes', 60: 'After 1 hour', [-1]: 'Only when I lock it' };
export const KINDS = { pin4: { name: '4-digit code', digits: 4 }, pin6: { name: '6-digit code', digits: 6 }, text: { name: 'Letters and numbers', digits: 0 } };

export const security = { enabled: false, kind: 'pin6', salt: null, hash: null, rounds: ROUNDS, autoLock: 1, faceId: null, failures: 0, waitUntil: 0 };

const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const b64url = buf => b64(buf).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const rand = n => crypto.getRandomValues(new Uint8Array(n));

/** Whether this device and browser can use Face ID (or Touch ID) for web apps. Checked once at start. */
export const device = { faceId: false };

export async function loadSecurity() {
  Object.assign(security, (await store.get(KEY, null)) || {});
  device.faceId = await faceIdAvailable();
  return security;
}
const persist = () => store.set(KEY, { ...security });

async function derive(pass, salt, rounds) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: rounds, hash: 'SHA-256' }, base, 256));
}

const same = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0; };

export function validPasscode(pass, kind) {
  if (kind === 'text') return pass.length >= 4;
  return new RegExp(`^\\d{${KINDS[kind].digits}}$`).test(pass);
}

/** Turns the lock on, or changes the passcode. */
export async function setPasscode(pass, kind) {
  const salt = rand(16);
  security.kind = kind;
  security.salt = b64(salt);
  security.rounds = ROUNDS;
  security.hash = b64(await derive(pass, salt, ROUNDS));
  security.enabled = true;
  security.failures = 0; security.waitUntil = 0;
  await persist();
}

export async function turnOff() {
  Object.assign(security, { enabled: false, salt: null, hash: null, faceId: null, failures: 0, waitUntil: 0 });
  await persist();
}

/** Seconds to wait before the next try, after several wrong passcodes. */
export const waitSeconds = () => Math.max(0, Math.ceil((security.waitUntil - Date.now()) / 1000));
const WAITS = [0, 0, 0, 0, 0, 30, 60, 300, 900];

/** Checks a passcode. Returns true, false, or { wait: seconds }. */
export async function checkPasscode(pass) {
  if (!security.enabled) return true;
  const w = waitSeconds();
  if (w) return { wait: w };
  const ok = same(await derive(pass, unb64(security.salt), security.rounds || ROUNDS), unb64(security.hash));
  if (ok) { if (security.failures) { security.failures = 0; security.waitUntil = 0; await persist(); } return true; }
  security.failures += 1;
  const secs = WAITS[Math.min(security.failures, WAITS.length - 1)];
  if (secs) security.waitUntil = Date.now() + secs * 1000;
  await persist();
  return secs ? { wait: secs } : false;
}

export async function setAutoLock(min) { security.autoLock = Number(min); await persist(); }

// ---------- Face ID (device authenticator) ----------

export async function faceIdAvailable() {
  try { return !!(window.PublicKeyCredential && window.isSecureContext && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); }
  catch { return false; }
}

/** Sets up Face ID. The device asks for Face ID, and only a public key is kept here. */
export async function enrollFaceId(name = 'Chapters of Mine') {
  const cred = await navigator.credentials.create({
    publicKey: {
      rp: { name: 'Chapters of Mine', id: location.hostname },
      user: { id: rand(16), name: 'chapters-of-mine', displayName: name || 'Chapters of Mine' },
      challenge: rand(32),
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
      timeout: 60000,
      attestation: 'none'
    }
  });
  const r = cred.response;
  const spki = r.getPublicKey?.();
  if (!spki) throw new Error('This browser cannot set up Face ID for web apps.');
  security.faceId = { id: b64(cred.rawId), key: b64(spki), alg: r.getPublicKeyAlgorithm?.() ?? -7 };
  await persist();
}

export async function removeFaceId() { security.faceId = null; await persist(); }

/** DER-encoded ECDSA signature to the raw r|s form WebCrypto expects. */
function derToRaw(der) {
  let i = 2;
  const read = () => { i++; let len = der[i++]; let v = der.slice(i, i + len); i += len; while (v.length > 32 && v[0] === 0) v = v.slice(1); const out = new Uint8Array(32); out.set(v, 32 - v.length); return out; };
  const r = read(), s = read();
  const raw = new Uint8Array(64); raw.set(r); raw.set(s, 32);
  return raw;
}

/** Asks for Face ID and checks the device's signed answer. Resolves true when it is genuine. */
export async function unlockWithFaceId() {
  if (!security.faceId) return false;
  const challenge = rand(32);
  const a = await navigator.credentials.get({
    publicKey: { challenge, allowCredentials: [{ type: 'public-key', id: unb64(security.faceId.id), transports: ['internal'] }], userVerification: 'required', timeout: 60000, rpId: location.hostname }
  });
  const r = a.response;
  const client = JSON.parse(new TextDecoder().decode(r.clientDataJSON));
  if (client.type !== 'webauthn.get' || client.challenge !== b64url(challenge) || client.origin !== location.origin) return false;
  const auth = new Uint8Array(r.authenticatorData);
  const flags = auth[32];
  if (!(flags & 0x01) || !(flags & 0x04)) return false; // the person was present and verified
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', r.clientDataJSON));
  const signed = new Uint8Array(auth.length + hash.length); signed.set(auth); signed.set(hash, auth.length);
  const sig = new Uint8Array(r.signature);
  if (security.faceId.alg === -257) {
    const key = await crypto.subtle.importKey('spki', unb64(security.faceId.key), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    return crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, sig, signed);
  }
  const key = await crypto.subtle.importKey('spki', unb64(security.faceId.key), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  return crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, derToRaw(sig), signed);
}
