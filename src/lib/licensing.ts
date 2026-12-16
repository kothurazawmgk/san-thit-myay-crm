const DEVICE_ID_STORAGE_KEY = 'santhitmyay_device_id';
const TRIAL_START_STORAGE_KEY = 'santhitmyay_trial_started_at';
const LICENSE_KEY_STORAGE_KEY = 'santhitmyay_license_key';
const MANUAL_LOCK_STORAGE_KEY = 'santhitmyay_license_locked';

export const TRIAL_DURATION_DAYS = 7;
export const ADMIN_MASTER_PIN = '202687';

const LICENSE_SALT = 'SanThitMyay::CRM::2026::v1::DeviceLicenseSalt#7391';
// 32 unambiguous characters (omits 0, O, 1, I) so 256 % 32 === 0
const KEY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const DEVICE_ID_REGEX = /^STM-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
const SERIAL_KEY_REGEX = /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

function randomAlphabetString(length: number): string {
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let out = '';
  for (let i = 0; i < length; i++) {
    out += KEY_ALPHABET[bytes[i] % KEY_ALPHABET.length];
  }
  return out;
}

// Pure-JS FIPS 180-4 SHA-256 fallback when crypto.subtle is unavailable (e.g. non-HTTPS LAN testing)
function sha256PureJs(bytes: Uint8Array): Uint8Array {
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);

  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const W = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      W[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }

    let a = H[0];
    let b = H[1];
    let c = H[2];
    let d = H[3];
    let e = H[4];
    let f = H[5];
    let g = H[6];
    let h = H[7];

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) {
    outView.setUint32(i * 4, H[i], false);
  }
  return out;
}

async function sha256Bytes(input: string): Promise<Uint8Array> {
  const encoded = new TextEncoder().encode(input);
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function') {
    try {
      const buffer = await crypto.subtle.digest('SHA-256', encoded);
      return new Uint8Array(buffer);
    } catch {
      return sha256PureJs(encoded);
    }
  }
  return sha256PureJs(encoded);
}

export function normalizeDeviceId(raw: string): string {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!clean) return '';
  const body = clean.startsWith('STM') ? clean.slice(3, 11) : clean.slice(0, 8);
  if (body.length !== 8) {
    return raw.trim().toUpperCase();
  }
  return `STM-${body.slice(0, 4)}-${body.slice(4, 8)}`;
}

export function formatDeviceIdInput(raw: string): string {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!clean) return '';
  if (clean.startsWith('STM')) {
    const body = clean.slice(3, 11);
    if (body.length === 0) return 'STM';
    if (body.length <= 4) return `STM-${body}`;
    return `STM-${body.slice(0, 4)}-${body.slice(4, 8)}`;
  }
  if (clean.length <= 2 && 'STM'.startsWith(clean)) {
    return clean;
  }
  const body = clean.slice(0, 8);
  if (body.length <= 4) return `STM-${body}`;
  return `STM-${body.slice(0, 4)}-${body.slice(4, 8)}`;
}

export function isValidDeviceId(raw: string): boolean {
  return DEVICE_ID_REGEX.test(normalizeDeviceId(raw));
}

export function formatSerialKeyInput(raw: string): string {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  if (clean.length <= 4) return clean;
  if (clean.length <= 8) return `${clean.slice(0, 4)}-${clean.slice(4)}`;
  return `${clean.slice(0, 4)}-${clean.slice(4, 8)}-${clean.slice(8, 12)}`;
}

export function isValidSerialKeyFormat(raw: string): boolean {
  return SERIAL_KEY_REGEX.test(formatSerialKeyInput(raw));
}

/**
 * Computes the deterministic XXXX-XXXX-XXXX activation key for a given Device ID
 * using Salted SHA-256. Shared identically by both verification and the Admin Key Generator.
 */
export async function generateLicenseKey(deviceId: string): Promise<string> {
  const normalized = normalizeDeviceId(deviceId);
  if (!DEVICE_ID_REGEX.test(normalized)) {
    throw new Error('INVALID_DEVICE_ID');
  }
  const payload = `${LICENSE_SALT}|${normalized}|v1`;
  const digest = await sha256Bytes(payload);
  let chars = '';
  for (let i = 0; i < 12; i++) {
    chars += KEY_ALPHABET[digest[i] % KEY_ALPHABET.length];
  }
  return `${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
}

export async function verifyLicenseKey(deviceId: string, candidateKey: string): Promise<boolean> {
  const normalizedDevice = normalizeDeviceId(deviceId);
  const formattedKey = formatSerialKeyInput(candidateKey);
  if (!DEVICE_ID_REGEX.test(normalizedDevice) || !SERIAL_KEY_REGEX.test(formattedKey)) {
    return false;
  }
  const expectedKey = await generateLicenseKey(normalizedDevice);
  return formattedKey === expectedKey;
}

export function verifyAdminMasterPin(pin: string): boolean {
  return pin.trim() === ADMIN_MASTER_PIN;
}

export function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && DEVICE_ID_REGEX.test(existing)) {
      return existing;
    }
    const generated = `STM-${randomAlphabetString(4)}-${randomAlphabetString(4)}`;
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `STM-${randomAlphabetString(4)}-${randomAlphabetString(4)}`;
  }
}

export function getOrInitTrialStartedAt(): number {
  try {
    const raw = localStorage.getItem(TRIAL_START_STORAGE_KEY);
    const parsed = raw ? Number(raw) : NaN;
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
    const now = Date.now();
    localStorage.setItem(TRIAL_START_STORAGE_KEY, String(now));
    return now;
  } catch {
    return Date.now();
  }
}

export function getTrialDaysRemaining(trialStartedAt: number): number {
  const elapsedMs = Math.max(0, Date.now() - trialStartedAt);
  const totalMs = TRIAL_DURATION_DAYS * 24 * 60 * 60 * 1000;
  if (elapsedMs >= totalMs) return 0;
  return Math.ceil((totalMs - elapsedMs) / (24 * 60 * 60 * 1000));
}

export function getStoredLicenseKey(): string {
  try {
    return localStorage.getItem(LICENSE_KEY_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveStoredLicenseKey(key: string): void {
  try {
    localStorage.setItem(LICENSE_KEY_STORAGE_KEY, formatSerialKeyInput(key));
    localStorage.removeItem(MANUAL_LOCK_STORAGE_KEY);
  } catch {
    // ignore storage failures
  }
}

export function clearStoredLicenseKey(): void {
  try {
    localStorage.removeItem(LICENSE_KEY_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function isManualLockActive(): boolean {
  try {
    return localStorage.getItem(MANUAL_LOCK_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setManualLockActive(locked: boolean): void {
  try {
    if (locked) {
      localStorage.setItem(MANUAL_LOCK_STORAGE_KEY, '1');
    } else {
      localStorage.removeItem(MANUAL_LOCK_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}
