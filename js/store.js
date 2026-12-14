// Safehouse storage: everything lives in this browser's IndexedDB, encrypted with AES-GCM.
// The vault code (PIN) derives the key with PBKDF2. A second "decoy" code opens a separate, harmless vault.
// Photos are stored as separate encrypted blobs, keyed by a random data key kept inside the vault.

const DB_NAME = 'safehouse', DB_VER = 1;
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));

function openDB() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, DB_VER);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      if (!db.objectStoreNames.contains('blobs')) db.createObjectStore('blobs');
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
let dbp = null;
const db = () => (dbp ||= openDB());
async function tx(store, mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction(store, mode), s = t.objectStore(store);
    let out; const r = fn(s);
    if (r) r.onsuccess = () => { out = r.result; };
    t.oncomplete = () => res(out);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error);
  });
}
const kvGet = (k) => tx('kv', 'readonly', s => s.get(k));
const kvSet = (k, v) => tx('kv', 'readwrite', s => s.put(v, k));
const kvDel = (k) => tx('kv', 'readwrite', s => s.delete(k));

async function deriveKey(pin, salt) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 310000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function seal(key, bytes) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes);
  return { iv: b64(iv), ct: b64(ct) };
}
async function open(key, box) {
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, key, unb64(box.ct));
}

// ---------- session ----------
const S = { slot: null, key: null, salt: null, dek: null, vault: null, listeners: new Set(), saveTimer: 0 };

export const isSetUp = async () => !!(await kvGet('vault:real'));
export const currentSlot = () => S.slot; // 'real' | 'decoy'
export const getVault = () => S.vault;
export function subscribe(fn) { S.listeners.add(fn); return () => S.listeners.delete(fn); }
const emit = () => S.listeners.forEach(f => f(S.vault));

async function writeVault() {
  if (!S.key) return;
  const box = await seal(S.key, enc.encode(JSON.stringify(S.vault)));
  await kvSet('vault:' + S.slot, { salt: b64(S.salt), ...box });
}
export function update(fn) {
  const next = structuredClone(S.vault);
  fn(next);
  S.vault = next;
  emit();
  clearTimeout(S.saveTimer);
  S.saveTimer = setTimeout(() => writeVault().catch(e => console.error('save failed', e)), 250);
}
export async function flush() { clearTimeout(S.saveTimer); await writeVault(); }

async function makeVault(slot, pin, vault) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveKey(pin, salt);
  const dek = crypto.getRandomValues(new Uint8Array(32));
  vault.dek = b64(dek);
  const box = await seal(key, enc.encode(JSON.stringify(vault)));
  await kvSet('vault:' + slot, { salt: b64(salt), ...box });
}

export async function createVaults({ pin, decoyPin, vault, decoyVault }) {
  await makeVault('real', pin, vault);
  if (decoyPin) await makeVault('decoy', decoyPin, decoyVault);
  else await kvDel('vault:decoy');
}

async function tryOpen(slot, pin) {
  const rec = await kvGet('vault:' + slot);
  if (!rec) return null;
  const salt = unb64(rec.salt), key = await deriveKey(pin, salt);
  try {
    const data = JSON.parse(dec.decode(await open(key, rec)));
    return { key, salt, data };
  } catch { return null; }
}
export async function unlock(pin) {
  for (const slot of ['real', 'decoy']) {
    const r = await tryOpen(slot, pin);
    if (r) {
      Object.assign(S, { slot, key: r.key, salt: r.salt, vault: r.data });
      S.dek = await crypto.subtle.importKey('raw', unb64(r.data.dek), 'AES-GCM', false, ['encrypt', 'decrypt']);
      emit();
      return slot;
    }
  }
  return null;
}
export async function lock() {
  await flush().catch(() => {});
  Object.assign(S, { slot: null, key: null, salt: null, dek: null, vault: null });
  photoCache.forEach(u => URL.revokeObjectURL(u)); photoCache.clear();
  emit();
}
export async function changePin(oldPin, newPin) {
  const r = await tryOpen(S.slot, oldPin);
  if (!r) return false;
  S.salt = crypto.getRandomValues(new Uint8Array(16));
  S.key = await deriveKey(newPin, S.salt);
  await writeVault();
  return true;
}
export async function setDecoy(pin, decoyVault) {
  if (S.slot !== 'real') return;
  if (pin) await makeVault('decoy', pin, decoyVault); else await kvDel('vault:decoy');
}
export const hasDecoy = async () => !!(await kvGet('vault:decoy'));
export async function checkPin(pin) { return !!(await tryOpen(S.slot, pin)); }

// ---------- photos ----------
const photoCache = new Map();
const pid = () => S.slot + ':' + crypto.randomUUID();
export async function savePhoto(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, S.dek, bytes);
  const id = pid();
  await tx('blobs', 'readwrite', s => s.put({ iv, ct, type: blob.type || 'image/jpeg' }, id));
  return id;
}
export async function photoURL(id) {
  if (!id || !S.dek) return null;
  if (photoCache.has(id)) return photoCache.get(id);
  const rec = await tx('blobs', 'readonly', s => s.get(id));
  if (!rec) return null;
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: rec.iv }, S.dek, rec.ct);
  const url = URL.createObjectURL(new Blob([pt], { type: rec.type }));
  photoCache.set(id, url);
  return url;
}
export async function deletePhoto(id) { if (id) await tx('blobs', 'readwrite', s => s.delete(id)); }

// Shrink camera photos before storing: phones shoot 12MP, the vault only needs ~1600px.
export async function compressImage(file, max = 1600, quality = 0.82) {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return file;
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise(r => c.toBlob(b => r(b || file), 'image/jpeg', quality));
}

// ---------- backup ----------
// The backup file is the encrypted vault record(s) plus encrypted photos, exactly as stored.
// It can only be opened with the same vault code.
export async function exportBackup() {
  await flush();
  const out = { app: 'safehouse', v: 1, created: new Date().toISOString(), kv: {}, blobs: {} };
  for (const k of ['vault:real', 'vault:decoy']) { const v = await kvGet(k); if (v) out.kv[k] = v; }
  const d = await db();
  await new Promise((res, rej) => {
    const t = d.transaction('blobs', 'readonly'); const s = t.objectStore('blobs');
    const r = s.openCursor();
    r.onsuccess = () => { const c = r.result; if (!c) return; out.blobs[c.key] = { iv: b64(c.value.iv), ct: b64(c.value.ct), type: c.value.type }; c.continue(); };
    t.oncomplete = res; t.onerror = () => rej(t.error);
  });
  return new Blob([JSON.stringify(out)], { type: 'application/json' });
}
export async function importBackup(file) {
  const data = JSON.parse(await file.text());
  if (data.app !== 'safehouse' || !data.kv || !data.kv['vault:real']) throw new Error('Not a Safehouse backup');
  await eraseAll();
  for (const [k, v] of Object.entries(data.kv)) await kvSet(k, v);
  for (const [k, v] of Object.entries(data.blobs || {})) await tx('blobs', 'readwrite', s => s.put({ iv: unb64(v.iv), ct: unb64(v.ct), type: v.type }, k));
}
export async function eraseAll() {
  Object.assign(S, { slot: null, key: null, salt: null, dek: null, vault: null });
  await tx('kv', 'readwrite', s => s.clear());
  await tx('blobs', 'readwrite', s => s.clear());
  emit();
}
// Settings that must be readable before unlock (auto-lock delay, whether to show the splash).
export const getPref = (k) => kvGet('pref:' + k);
export const setPref = (k, v) => kvSet('pref:' + k, v);
