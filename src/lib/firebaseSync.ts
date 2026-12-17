import { deleteApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, type Auth, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  initializeFirestore,
  limit,
  memoryLocalCache,
  persistentLocalCache,
  persistentSingleTabManager,
  query,
  serverTimestamp,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import type {
  Customer,
  EncryptedBackupImportStats,
  FirebaseCustomConfig,
  Followup,
  Property,
  TeamSyncSettings,
  TeamSyncSummary,
} from '../types/crm';
import { auth as defaultAuth, db as defaultDb } from './firebase';
import {
  FIELD_LIMITS,
  isValidSafeId,
  isValidTeamCode,
  normalizeTeamCode,
  sanitizeCustomerInput,
  sanitizeFollowupInput,
  sanitizePropertyInput,
} from './validation';

const TEAM_SETTINGS_STORAGE_KEY = 'santhitmyay_team_sync_settings_v1';
const TEAM_META_STORAGE_KEY = 'santhitmyay_team_sync_meta_v1';
const TEAM_CACHE_STORAGE_KEY = 'santhitmyay_team_cache_v1';
const CUSTOM_TEAM_APP_NAME = 'santhitmyay_custom_team_app';

export const EMPTY_CUSTOM_FIREBASE_CONFIG: FirebaseCustomConfig = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: '',
};

export const DEFAULT_TEAM_SYNC_SETTINGS: TeamSyncSettings = {
  teamCode: '',
  teamPin: '',
  agentName: '',
  customFirebaseEnabled: false,
  customFirebaseConfig: { ...EMPTY_CUSTOM_FIREBASE_CONFIG },
};

export interface TeamSyncMeta {
  lastSyncedAt: string | null;
  lastSummary: TeamSyncSummary | null;
}

export interface TeamLocalCacheBucket {
  customers: Customer[];
  properties: Property[];
  followups: Followup[];
}

export type TeamCacheMap = Record<string, TeamLocalCacheBucket>;

export class TeamSyncError extends Error {
  code:
    | 'OFFLINE'
    | 'INVALID_TEAM_CODE'
    | 'AUTH_REQUIRED'
    | 'INVALID_TEAM_PIN'
    | 'INVALID_FIREBASE_CONFIG'
    | 'WRONG_TEAM_KEY'
    | 'INVALID_BACKUP_FORMAT'
    | 'SYNC_FAILED';

  constructor(
    code:
      | 'OFFLINE'
      | 'INVALID_TEAM_CODE'
      | 'AUTH_REQUIRED'
      | 'INVALID_TEAM_PIN'
      | 'INVALID_FIREBASE_CONFIG'
      | 'WRONG_TEAM_KEY'
      | 'INVALID_BACKUP_FORMAT'
      | 'SYNC_FAILED',
    message: string
  ) {
    super(message);
    this.name = 'TeamSyncError';
    this.code = code;
  }
}

export function sanitizeCustomFirebaseConfig(
  raw: Partial<FirebaseCustomConfig> | null | undefined
): FirebaseCustomConfig {
  return {
    apiKey: String(raw?.apiKey ?? '').trim(),
    authDomain: String(raw?.authDomain ?? '').trim(),
    projectId: String(raw?.projectId ?? '').trim(),
    storageBucket: String(raw?.storageBucket ?? '').trim(),
    messagingSenderId: String(raw?.messagingSenderId ?? '').trim(),
    appId: String(raw?.appId ?? '').trim(),
  };
}

export function isCustomFirebaseConfigComplete(
  cfg: Partial<FirebaseCustomConfig> | null | undefined
): boolean {
  if (!cfg) return false;
  return Boolean(
    cfg.apiKey?.trim() &&
      cfg.projectId?.trim() &&
      cfg.appId?.trim() &&
      cfg.authDomain?.trim()
  );
}

/**
 * Parses either raw JSON or copied Firebase Console JS snippet (firebaseConfig = { ... })
 */
export function parseFirebaseConfigSnippet(input: string): FirebaseCustomConfig | null {
  const raw = (input ?? '').trim();
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<FirebaseCustomConfig>;
    const clean = sanitizeCustomFirebaseConfig(parsed);
    if (clean.apiKey || clean.projectId) return clean;
  } catch {
    // Fallback to regex field extraction for JS object literals
  }

  const extractField = (key: keyof FirebaseCustomConfig): string => {
    const re = new RegExp(`["']?${key}["']?\\s*:\\s*["'\`]([^"'\`]+)["'\`]`, 'i');
    const match = raw.match(re);
    return match ? match[1].trim() : '';
  };

  const extracted: FirebaseCustomConfig = {
    apiKey: extractField('apiKey'),
    authDomain: extractField('authDomain'),
    projectId: extractField('projectId'),
    storageBucket: extractField('storageBucket'),
    messagingSenderId: extractField('messagingSenderId'),
    appId: extractField('appId'),
  };

  if (!extracted.apiKey && !extracted.projectId) return null;
  return extracted;
}

export function readTeamSyncSettings(): TeamSyncSettings {
  try {
    const raw = localStorage.getItem(TEAM_SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_TEAM_SYNC_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<TeamSyncSettings>;
    return {
      teamCode: normalizeTeamCode(parsed.teamCode ?? ''),
      teamPin: String(parsed.teamPin ?? '').trim().slice(0, 32),
      agentName: String(parsed.agentName ?? '').trim().slice(0, FIELD_LIMITS.DISPLAY_NAME_MAX),
      customFirebaseEnabled: Boolean(parsed.customFirebaseEnabled),
      customFirebaseConfig: sanitizeCustomFirebaseConfig(parsed.customFirebaseConfig),
    };
  } catch {
    return { ...DEFAULT_TEAM_SYNC_SETTINGS };
  }
}

export function saveTeamSyncSettings(settings: TeamSyncSettings): TeamSyncSettings {
  const clean: TeamSyncSettings = {
    teamCode: normalizeTeamCode(settings.teamCode),
    teamPin: String(settings.teamPin ?? '').trim().slice(0, 32),
    agentName: String(settings.agentName ?? '').trim().slice(0, FIELD_LIMITS.DISPLAY_NAME_MAX),
    customFirebaseEnabled: Boolean(settings.customFirebaseEnabled),
    customFirebaseConfig: sanitizeCustomFirebaseConfig(settings.customFirebaseConfig),
  };
  try {
    localStorage.setItem(TEAM_SETTINGS_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // ignore storage quota errors
  }
  return clean;
}

export function readTeamSyncMeta(): TeamSyncMeta {
  try {
    const raw = localStorage.getItem(TEAM_META_STORAGE_KEY);
    if (!raw) return { lastSyncedAt: null, lastSummary: null };
    const parsed = JSON.parse(raw) as Partial<TeamSyncMeta>;
    return {
      lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : null,
      lastSummary: parsed.lastSummary ?? null,
    };
  } catch {
    return { lastSyncedAt: null, lastSummary: null };
  }
}

export function saveTeamSyncMeta(meta: TeamSyncMeta): void {
  try {
    localStorage.setItem(TEAM_META_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // ignore
  }
}

export function readTeamCacheMap(): TeamCacheMap {
  try {
    const raw = localStorage.getItem(TEAM_CACHE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as TeamCacheMap;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function writeTeamCacheMap(map: TeamCacheMap): void {
  try {
    localStorage.setItem(TEAM_CACHE_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

// --- Dynamic BYO Firebase Instance Management ---
let cachedCustomSig = '';
let cachedCustomApp: FirebaseApp | null = null;
let cachedCustomDb: Firestore | null = null;
let cachedCustomAuth: Auth | null = null;

function createCustomFirestore(app: FirebaseApp): Firestore {
  try {
    return initializeFirestore(app, {
      experimentalForceLongPolling: true,
      localCache: persistentLocalCache({
        tabManager: persistentSingleTabManager({ forceOwnership: true }),
      }),
    });
  } catch {
    try {
      return initializeFirestore(app, {
        experimentalForceLongPolling: true,
        localCache: memoryLocalCache(),
      });
    } catch {
      return getFirestore(app);
    }
  }
}

export async function getActiveSyncFirebase(settings: TeamSyncSettings): Promise<{
  db: Firestore;
  auth: Auth;
  isCustomFirebase: boolean;
}> {
  if (!settings.customFirebaseEnabled) {
    return { db: defaultDb, auth: defaultAuth, isCustomFirebase: false };
  }

  const cfg = sanitizeCustomFirebaseConfig(settings.customFirebaseConfig);
  if (!isCustomFirebaseConfigComplete(cfg)) {
    throw new TeamSyncError(
      'INVALID_FIREBASE_CONFIG',
      'Custom Firebase config is missing required fields (apiKey, authDomain, projectId, appId).'
    );
  }

  const sig = JSON.stringify(cfg);
  if (cachedCustomApp && cachedCustomDb && cachedCustomAuth && cachedCustomSig === sig) {
    return { db: cachedCustomDb, auth: cachedCustomAuth, isCustomFirebase: true };
  }

  const existing = getApps().find((a) => a.name === CUSTOM_TEAM_APP_NAME);
  if (existing) {
    await deleteApp(existing).catch(() => undefined);
  }

  const app = initializeApp(cfg, CUSTOM_TEAM_APP_NAME);
  const customDb = createCustomFirestore(app);
  const customAuth = getAuth(app);

  cachedCustomSig = sig;
  cachedCustomApp = app;
  cachedCustomDb = customDb;
  cachedCustomAuth = customAuth;

  return { db: customDb, auth: customAuth, isCustomFirebase: true };
}

export async function signInCustomFirebaseGoogle(
  settings: TeamSyncSettings
): Promise<User | null> {
  const { auth, isCustomFirebase } = await getActiveSyncFirebase(settings);
  if (!isCustomFirebase) return null;
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutCustomFirebase(settings: TeamSyncSettings): Promise<void> {
  if (!settings.customFirebaseEnabled) return;
  try {
    const { auth } = await getActiveSyncFirebase(settings);
    await signOut(auth);
  } catch {
    // ignore
  }
}

// --- Pure-JS SHA-256 + Web Crypto Helpers ---
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function sha256BytesPure(data: Uint8Array): Uint8Array {
  const msgLen = data.length;
  const bitLenHi = Math.floor((msgLen * 8) / 0x100000000);
  const bitLenLo = (msgLen * 8) >>> 0;
  const paddedLen = Math.ceil((msgLen + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(data);
  padded[msgLen] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, bitLenHi, false);
  view.setUint32(paddedLen - 4, bitLenLo, false);

  const h = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let i = 0; i < paddedLen; i += 64) {
    for (let t = 0; t < 16; t++) {
      w[t] = view.getUint32(i + t * 4, false);
    }
    for (let t = 16; t < 64; t++) {
      const s0 = rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >>> 3);
      const s1 = rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >>> 10);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, hh] = h;
    for (let t = 0; t < 64; t++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (hh + S1 + ch + SHA256_K[t] + w[t]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      hh = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h[0] = (h[0] + a) >>> 0;
    h[1] = (h[1] + b) >>> 0;
    h[2] = (h[2] + c) >>> 0;
    h[3] = (h[3] + d) >>> 0;
    h[4] = (h[4] + e) >>> 0;
    h[5] = (h[5] + f) >>> 0;
    h[6] = (h[6] + g) >>> 0;
    h[7] = (h[7] + hh) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) {
    outView.setUint32(i * 4, h[i], false);
  }
  return out;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export async function hashTeamPin(teamCode: string, pin: string): Promise<string> {
  const normalizedCode = normalizeTeamCode(teamCode);
  const cleanPin = (pin ?? '').trim();
  if (!cleanPin) return '';
  const input = new TextEncoder().encode(`STM_PIN_V1:${normalizedCode}:${cleanPin}`);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', input);
    return bytesToHex(new Uint8Array(digest));
  }
  return bytesToHex(sha256BytesPure(input));
}

// --- Timestamp & Record Normalization Helpers ---
export function getRecordUpdatedMs(rec: { updatedAt?: string; updatedAtMs?: number }): number {
  if (typeof rec.updatedAt === 'string' && rec.updatedAt) {
    const parsed = Date.parse(rec.updatedAt);
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.max(parsed, Number(rec.updatedAtMs ?? 0));
    }
  }
  const ms = Number(rec.updatedAtMs ?? 0);
  return Number.isFinite(ms) && ms > 0 ? ms : 0;
}

export function ensureIsoTimestamp(updatedAt?: string, updatedAtMs?: number): string {
  if (typeof updatedAt === 'string' && !Number.isNaN(Date.parse(updatedAt))) {
    return new Date(updatedAt).toISOString();
  }
  const ms = Number(updatedAtMs);
  if (Number.isFinite(ms) && ms > 0) {
    return new Date(ms).toISOString();
  }
  return new Date().toISOString();
}

export function normalizeCustomerRecord(
  raw: Partial<Customer> & { id: string },
  fallbackTeamCode = '',
  fallbackAgent = ''
): Customer {
  const clean = sanitizeCustomerInput({
    name: String(raw.name ?? ''),
    phone: String(raw.phone ?? ''),
    email: String(raw.email ?? ''),
    secondaryContact: String(raw.secondaryContact ?? ''),
    clientType: raw.clientType ?? 'buyer',
    stage: raw.stage ?? 'new',
    budgetLakhs: Number(raw.budgetLakhs ?? 0),
    preferredTownship: String(raw.preferredTownship ?? ''),
    ward: String(raw.ward ?? ''),
    propertyInterest: raw.propertyInterest ?? 'condo',
    source: raw.source ?? 'phone',
    nextFollowupDate: String(raw.nextFollowupDate ?? ''),
    notes: String(raw.notes ?? ''),
  });
  const createdMs = Number(raw.createdAtMs) || Date.now();
  const updatedMs = getRecordUpdatedMs(raw) || createdMs;
  const iso = ensureIsoTimestamp(raw.updatedAt, updatedMs);
  const teamCode = normalizeTeamCode(raw.teamCode ?? fallbackTeamCode);
  return {
    id: raw.id,
    ownerId: String(raw.ownerId ?? 'local_device'),
    ...clean,
    createdAtMs: createdMs,
    updatedAtMs: updatedMs,
    updatedAt: iso,
    teamCode: teamCode || undefined,
    createdBy: String(raw.createdBy ?? fallbackAgent).trim().slice(0, FIELD_LIMITS.DISPLAY_NAME_MAX) || undefined,
    isDeleted: Boolean(raw.isDeleted),
    isLocalOnly: raw.isLocalOnly,
    hasPendingWrites: raw.hasPendingWrites,
  };
}

export function normalizePropertyRecord(
  raw: Partial<Property> & { id: string },
  fallbackTeamCode = '',
  fallbackAgent = ''
): Property {
  const clean = sanitizePropertyInput({
    title: String(raw.title ?? ''),
    propertyCode: String(raw.propertyCode ?? ''),
    propertyType: raw.propertyType ?? 'condo',
    landType: raw.landType ?? '',
    facing: raw.facing ?? '',
    listingMode: raw.listingMode ?? 'sale',
    priceLakhs: Number(raw.priceLakhs ?? 0),
    commissionRate: raw.commissionRate ?? '',
    township: String(raw.township ?? ''),
    ward: String(raw.ward ?? ''),
    areaSize: String(raw.areaSize ?? ''),
    squareFeet: String(raw.squareFeet ?? ''),
    pricePerSqft: String(raw.pricePerSqft ?? ''),
    bedrooms: Number(raw.bedrooms ?? 0),
    sellerName: String(raw.sellerName ?? ''),
    sellerPhone: String(raw.sellerPhone ?? ''),
    status: raw.status ?? 'available',
    description: String(raw.description ?? ''),
    recordedBy: String(raw.recordedBy ?? ''),
    recordedByMemberId: String(raw.recordedByMemberId ?? ''),
    latitude: Number(raw.latitude ?? 0),
    longitude: Number(raw.longitude ?? 0),
    mapAddress: String(raw.mapAddress ?? ''),
    photoCount: Number(raw.photoCount ?? 0),
  });
  const createdMs = Number(raw.createdAtMs) || Date.now();
  const updatedMs = getRecordUpdatedMs(raw) || createdMs;
  const iso = ensureIsoTimestamp(raw.updatedAt, updatedMs);
  const teamCode = normalizeTeamCode(raw.teamCode ?? fallbackTeamCode);
  return {
    id: raw.id,
    ownerId: String(raw.ownerId ?? 'local_device'),
    ...clean,
    createdAtMs: createdMs,
    updatedAtMs: updatedMs,
    updatedAt: iso,
    teamCode: teamCode || undefined,
    createdBy:
      String(raw.createdBy ?? clean.recordedBy ?? fallbackAgent)
        .trim()
        .slice(0, FIELD_LIMITS.DISPLAY_NAME_MAX) || undefined,
    isDeleted: Boolean(raw.isDeleted),
    isLocalOnly: raw.isLocalOnly,
    hasPendingWrites: raw.hasPendingWrites,
  };
}

export function normalizeFollowupRecord(
  raw: Partial<Followup> & { id: string },
  fallbackTeamCode = '',
  fallbackAgent = ''
): Followup {
  const clean = sanitizeFollowupInput({
    customerId: String(raw.customerId ?? ''),
    customerName: String(raw.customerName ?? ''),
    propertyId: String(raw.propertyId ?? ''),
    channel: raw.channel ?? 'call',
    dueDate: String(raw.dueDate ?? ''),
    status: raw.status ?? 'pending',
    summary: String(raw.summary ?? ''),
    outcomeNote: String(raw.outcomeNote ?? ''),
  });
  const createdMs = Number(raw.createdAtMs) || Date.now();
  const updatedMs = getRecordUpdatedMs(raw) || createdMs;
  const iso = ensureIsoTimestamp(raw.updatedAt, updatedMs);
  const teamCode = normalizeTeamCode(raw.teamCode ?? fallbackTeamCode);
  return {
    id: raw.id,
    ownerId: String(raw.ownerId ?? 'local_device'),
    ...clean,
    createdAtMs: createdMs,
    updatedAtMs: updatedMs,
    updatedAt: iso,
    teamCode: teamCode || undefined,
    createdBy: String(raw.createdBy ?? fallbackAgent).trim().slice(0, FIELD_LIMITS.DISPLAY_NAME_MAX) || undefined,
    isDeleted: Boolean(raw.isDeleted),
    isLocalOnly: raw.isLocalOnly,
    hasPendingWrites: raw.hasPendingWrites,
  };
}

export function mergeRecordsByTimestamp<
  T extends { id: string; updatedAt?: string; updatedAtMs?: number; isDeleted?: boolean }
>(primary: T[], secondary: T[]): { merged: T[]; added: number; updated: number; skippedNewerLocal: number } {
  const map = new Map<string, T>();
  for (const item of primary) {
    if (!item?.id) continue;
    const prev = map.get(item.id);
    if (!prev || getRecordUpdatedMs(item) >= getRecordUpdatedMs(prev)) {
      map.set(item.id, item);
    }
  }

  let added = 0;
  let updated = 0;
  let skippedNewerLocal = 0;

  for (const incoming of secondary) {
    if (!incoming?.id) continue;
    const existing = map.get(incoming.id);
    if (!existing) {
      map.set(incoming.id, incoming);
      added += 1;
      continue;
    }
    const existingMs = getRecordUpdatedMs(existing);
    const incomingMs = getRecordUpdatedMs(incoming);
    if (incomingMs > existingMs) {
      map.set(incoming.id, incoming);
      updated += 1;
    } else {
      skippedNewerLocal += 1;
    }
  }

  return {
    merged: Array.from(map.values()).sort((a, b) => getRecordUpdatedMs(b) - getRecordUpdatedMs(a)),
    added,
    updated,
    skippedNewerLocal,
  };
}

// --- Two-Way Team Cloud Sync (Firestore teams/{teamCode}/...) ---
function mapRemoteListingToProperty(
  docId: string,
  data: Record<string, unknown>,
  teamCode: string
): Property {
  return normalizePropertyRecord(
    {
      id: String(data.id ?? docId),
      ownerId: String(data.ownerId ?? 'team_sync'),
      title: String(data.title ?? ''),
      propertyCode: String(data.propertyCode ?? ''),
      propertyType: (data.propertyType as Property['propertyType']) ?? 'condo',
      landType: (data.landType as Property['landType']) ?? '',
      facing: (data.facing as Property['facing']) ?? '',
      listingMode: (data.listingMode as Property['listingMode']) ?? 'sale',
      priceLakhs: Number(data.priceLakhs ?? 0),
      commissionRate: (data.commissionRate as Property['commissionRate']) ?? '',
      township: String(data.township ?? ''),
      ward: String(data.ward ?? ''),
      areaSize: String(data.areaSize ?? ''),
      squareFeet: String(data.squareFeet ?? ''),
      pricePerSqft: String(data.pricePerSqft ?? ''),
      bedrooms: Number(data.bedrooms ?? 0),
      sellerName: String(data.sellerName ?? ''),
      sellerPhone: String(data.sellerPhone ?? ''),
      status: (data.status as Property['status']) ?? 'available',
      description: String(data.description ?? ''),
      recordedBy: String(data.recordedBy ?? ''),
      recordedByMemberId: String(data.recordedByMemberId ?? ''),
      latitude: Number(data.latitude ?? 0),
      longitude: Number(data.longitude ?? 0),
      mapAddress: String(data.mapAddress ?? ''),
      photoCount: Number(data.photoCount ?? 0),
      createdAtMs: Number(data.createdAtMs ?? Date.now()),
      updatedAtMs: Number(data.updatedAtMs ?? Date.now()),
      updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
      teamCode: String(data.teamCode ?? teamCode),
      createdBy: String(data.createdBy ?? ''),
      isDeleted: Boolean(data.isDeleted),
    },
    teamCode
  );
}

function mapRemoteClientToCustomer(
  docId: string,
  data: Record<string, unknown>,
  teamCode: string
): Customer {
  return normalizeCustomerRecord(
    {
      id: String(data.id ?? docId),
      ownerId: String(data.ownerId ?? 'team_sync'),
      name: String(data.name ?? ''),
      phone: String(data.phone ?? ''),
      email: String(data.email ?? ''),
      secondaryContact: String(data.secondaryContact ?? ''),
      clientType: (data.clientType as Customer['clientType']) ?? 'buyer',
      stage: (data.stage as Customer['stage']) ?? 'new',
      budgetLakhs: Number(data.budgetLakhs ?? 0),
      preferredTownship: String(data.preferredTownship ?? ''),
      ward: String(data.ward ?? ''),
      propertyInterest: (data.propertyInterest as Customer['propertyInterest']) ?? 'condo',
      source: (data.source as Customer['source']) ?? 'phone',
      nextFollowupDate: String(data.nextFollowupDate ?? ''),
      notes: String(data.notes ?? ''),
      createdAtMs: Number(data.createdAtMs ?? Date.now()),
      updatedAtMs: Number(data.updatedAtMs ?? Date.now()),
      updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
      teamCode: String(data.teamCode ?? teamCode),
      createdBy: String(data.createdBy ?? ''),
      isDeleted: Boolean(data.isDeleted),
    },
    teamCode
  );
}

function mapRemoteFollowup(
  docId: string,
  data: Record<string, unknown>,
  teamCode: string
): Followup {
  return normalizeFollowupRecord(
    {
      id: String(data.id ?? docId),
      ownerId: String(data.ownerId ?? 'team_sync'),
      customerId: String(data.customerId ?? ''),
      customerName: String(data.customerName ?? ''),
      propertyId: String(data.propertyId ?? ''),
      channel: (data.channel as Followup['channel']) ?? 'call',
      dueDate: String(data.dueDate ?? ''),
      status: (data.status as Followup['status']) ?? 'pending',
      summary: String(data.summary ?? ''),
      outcomeNote: String(data.outcomeNote ?? ''),
      createdAtMs: Number(data.createdAtMs ?? Date.now()),
      updatedAtMs: Number(data.updatedAtMs ?? Date.now()),
      updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
      teamCode: String(data.teamCode ?? teamCode),
      createdBy: String(data.createdBy ?? ''),
      isDeleted: Boolean(data.isDeleted),
    },
    teamCode
  );
}

async function commitBatchedWrites(
  targetDb: Firestore,
  ops: Array<(batch: ReturnType<typeof writeBatch>) => void>
): Promise<void> {
  if (ops.length === 0) return;
  const CHUNK_SIZE = 350;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const batch = writeBatch(targetDb);
    for (const op of ops.slice(i, i + CHUNK_SIZE)) {
      op(batch);
    }
    await batch.commit();
  }
}

export async function syncTeamData(params: {
  settings: TeamSyncSettings;
  isOnline: boolean;
  localCustomers: Customer[];
  localProperties: Property[];
  localFollowups: Followup[];
}): Promise<{
  mergedCustomers: Customer[];
  mergedProperties: Property[];
  mergedFollowups: Followup[];
  summary: TeamSyncSummary;
}> {
  const { settings, isOnline, localCustomers, localProperties, localFollowups } = params;

  if (!isOnline) {
    throw new TeamSyncError('OFFLINE', 'Device is currently offline.');
  }

  const teamCode = normalizeTeamCode(settings.teamCode);
  if (!isValidTeamCode(teamCode)) {
    throw new TeamSyncError(
      'INVALID_TEAM_CODE',
      'Team Code must be 3-64 characters using A-Z, 0-9, hyphens, or underscores.'
    );
  }

  const { db: targetDb, auth: targetAuth, isCustomFirebase } = await getActiveSyncFirebase(settings);
  const currentUser = targetAuth.currentUser;
  const currentUid = currentUser?.uid ?? null;

  // Built-in Firebase enforces verified Google user + Master Gate team membership in firestore.rules
  if (!isCustomFirebase && (!currentUid || !currentUser?.emailVerified)) {
    throw new TeamSyncError(
      'AUTH_REQUIRED',
      'Please sign in with Google once to connect to Team Cloud Sync.'
    );
  }

  const cleanPin = (settings.teamPin ?? '').trim();
  const pinHash = await hashTeamPin(teamCode, cleanPin);
  const agentName =
    settings.agentName.trim().slice(0, FIELD_LIMITS.DISPLAY_NAME_MAX) ||
    currentUser?.displayName ||
    'Agent';

  try {
    // 1. Verify or initialize team workspace & membership
    const teamRef = doc(targetDb, 'teams', teamCode);
    let workspaceVerified = false;
    try {
      const teamSnap = await getDoc(teamRef);
      if (!teamSnap.exists()) {
        const initOps: Array<(batch: ReturnType<typeof writeBatch>) => void> = [
          (batch) =>
            batch.set(teamRef, {
              teamCode,
              createdByUid: currentUid || 'local_device',
              hasPin: Boolean(cleanPin),
              pinHash: cleanPin ? pinHash : '',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            }),
        ];
        if (currentUid) {
          initOps.push((batch) =>
            batch.set(doc(targetDb, 'teams', teamCode, 'members', currentUid), {
              uid: currentUid,
              teamCode,
              agentName: agentName || 'Agent',
              pinVerifier: cleanPin ? pinHash : '',
              joinedAt: serverTimestamp(),
            })
          );
        }
        await commitBatchedWrites(targetDb, initOps);
        workspaceVerified = true;
      } else {
        const data = teamSnap.data() as { hasPin?: boolean; pinHash?: string };
        if (data.hasPin) {
          if (!cleanPin || pinHash !== String(data.pinHash ?? '')) {
            throw new TeamSyncError(
              'INVALID_TEAM_PIN',
              'Incorrect or missing Team PIN for this Team Code.'
            );
          }
        }
        if (currentUid) {
          const memberRef = doc(targetDb, 'teams', teamCode, 'members', currentUid);
          const memberSnap = await getDoc(memberRef).catch(() => null);
          const existingVerifier = memberSnap?.exists()
            ? String(memberSnap.data()?.pinVerifier ?? '')
            : '';
          if (!memberSnap?.exists() || existingVerifier !== (cleanPin ? pinHash : '')) {
            await commitBatchedWrites(targetDb, [
              (batch) =>
                batch.set(memberRef, {
                  uid: currentUid,
                  teamCode,
                  agentName: agentName || 'Agent',
                  pinVerifier: cleanPin ? pinHash : '',
                  joinedAt: serverTimestamp(),
                }),
            ]);
          }
        }
        workspaceVerified = true;
      }
    } catch (err) {
      if (err instanceof TeamSyncError) throw err;
      // Custom Firebase projects may configure custom rules directly on listings/clients without /teams/{code} doc
      if (!isCustomFirebase) throw err;
    }

    // 2. Pull remote collections scoped strictly to teams/{teamCode}/...
    const [listingsSnap, clientsSnap, followupsSnap] = await Promise.all([
      getDocs(
        query(
          collection(targetDb, 'teams', teamCode, 'listings'),
          where('teamCode', '==', teamCode),
          limit(400)
        )
      ),
      getDocs(
        query(
          collection(targetDb, 'teams', teamCode, 'clients'),
          where('teamCode', '==', teamCode),
          limit(400)
        )
      ),
      getDocs(
        query(
          collection(targetDb, 'teams', teamCode, 'followups'),
          where('teamCode', '==', teamCode),
          limit(400)
        )
      ),
    ]);

    const remoteListingsMap = new Map<string, Property>();
    for (const d of listingsSnap.docs) {
      remoteListingsMap.set(d.id, mapRemoteListingToProperty(d.id, d.data(), teamCode));
    }

    const remoteClientsMap = new Map<string, Customer>();
    for (const d of clientsSnap.docs) {
      remoteClientsMap.set(d.id, mapRemoteClientToCustomer(d.id, d.data(), teamCode));
    }

    const remoteFollowupsMap = new Map<string, Followup>();
    for (const d of followupsSnap.docs) {
      remoteFollowupsMap.set(d.id, mapRemoteFollowup(d.id, d.data(), teamCode));
    }

    // 3. Reconcile Clients (Push newer local -> Pull newer remote)
    const writeOps: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
    const normalizedLocalClients = localCustomers
      .filter((c) => isValidSafeId(c.id))
      .map((c) => normalizeCustomerRecord(c, teamCode, agentName));
    const localClientMap = new Map(normalizedLocalClients.map((c) => [c.id, c]));

    let pushedClients = 0;
    let pulledClients = 0;
    const mergedClientsMap = new Map<string, Customer>();

    for (const [id, localRec] of localClientMap.entries()) {
      const remoteRec = remoteClientsMap.get(id);
      if (!remoteRec || getRecordUpdatedMs(localRec) > getRecordUpdatedMs(remoteRec)) {
        const preservedOwner = remoteRec
          ? remoteRec.ownerId
          : currentUid ||
            (localRec.ownerId && localRec.ownerId !== 'local_device'
              ? localRec.ownerId
              : 'local_device');
        const preservedCreatedAtMs = remoteRec ? remoteRec.createdAtMs : localRec.createdAtMs;
        const iso = ensureIsoTimestamp(localRec.updatedAt, localRec.updatedAtMs);
        const payload = {
          id,
          teamCode,
          ownerId: preservedOwner,
          name: localRec.name,
          phone: localRec.phone,
          email: localRec.email,
          secondaryContact: localRec.secondaryContact,
          clientType: localRec.clientType,
          stage: localRec.stage,
          budgetLakhs: localRec.budgetLakhs,
          preferredTownship: localRec.preferredTownship,
          ward: localRec.ward,
          propertyInterest: localRec.propertyInterest,
          source: localRec.source,
          nextFollowupDate: localRec.nextFollowupDate,
          notes: localRec.notes,
          createdBy: localRec.createdBy || agentName || '',
          isDeleted: Boolean(localRec.isDeleted),
          createdAtMs: preservedCreatedAtMs,
          updatedAtMs: getRecordUpdatedMs(localRec),
          updatedAt: iso,
          syncedAt: serverTimestamp(),
        };
        const docRef = doc(targetDb, 'teams', teamCode, 'clients', id);
        writeOps.push((batch) => batch.set(docRef, payload));
        pushedClients += 1;
        mergedClientsMap.set(id, {
          ...localRec,
          createdAtMs: preservedCreatedAtMs,
          ownerId: preservedOwner,
          teamCode,
          updatedAt: iso,
          isLocalOnly: false,
          hasPendingWrites: false,
        });
      } else if (getRecordUpdatedMs(remoteRec) > getRecordUpdatedMs(localRec)) {
        pulledClients += 1;
        mergedClientsMap.set(id, remoteRec);
      } else {
        mergedClientsMap.set(id, localRec);
      }
    }
    for (const [id, remoteRec] of remoteClientsMap.entries()) {
      if (!localClientMap.has(id)) {
        pulledClients += 1;
        mergedClientsMap.set(id, remoteRec);
      }
    }

    // 4. Reconcile Listings (Properties)
    const normalizedLocalProps = localProperties
      .filter((p) => isValidSafeId(p.id))
      .map((p) => normalizePropertyRecord(p, teamCode, agentName));
    const localPropMap = new Map(normalizedLocalProps.map((p) => [p.id, p]));

    let pushedListings = 0;
    let pulledListings = 0;
    const mergedPropsMap = new Map<string, Property>();

    for (const [id, localRec] of localPropMap.entries()) {
      const remoteRec = remoteListingsMap.get(id);
      if (!remoteRec || getRecordUpdatedMs(localRec) > getRecordUpdatedMs(remoteRec)) {
        const preservedOwner = remoteRec
          ? remoteRec.ownerId
          : currentUid ||
            (localRec.ownerId && localRec.ownerId !== 'local_device'
              ? localRec.ownerId
              : 'local_device');
        const preservedCreatedAtMs = remoteRec ? remoteRec.createdAtMs : localRec.createdAtMs;
        const iso = ensureIsoTimestamp(localRec.updatedAt, localRec.updatedAtMs);
        const safeTitle = localRec.title || 'Untitled Property';
        const safeCode = localRec.propertyCode || id.toUpperCase().slice(0, FIELD_LIMITS.PROPERTY_CODE_MAX);
        const safeTownship = localRec.township || '-';
        const safeWard = localRec.ward || '-';
        const payload = {
          id,
          teamCode,
          ownerId: preservedOwner,
          title: safeTitle,
          propertyCode: safeCode,
          propertyType: localRec.propertyType,
          landType: localRec.landType,
          facing: localRec.facing,
          listingMode: localRec.listingMode,
          priceLakhs: localRec.priceLakhs,
          commissionRate: localRec.commissionRate,
          township: safeTownship,
          ward: safeWard,
          areaSize: localRec.areaSize,
          squareFeet: localRec.squareFeet,
          pricePerSqft: localRec.pricePerSqft,
          bedrooms: localRec.bedrooms,
          sellerName: localRec.sellerName,
          sellerPhone: localRec.sellerPhone,
          status: localRec.status,
          description: localRec.description,
          recordedBy: localRec.recordedBy,
          recordedByMemberId: localRec.recordedByMemberId,
          latitude: localRec.latitude,
          longitude: localRec.longitude,
          mapAddress: localRec.mapAddress,
          photoCount: localRec.photoCount,
          createdBy: localRec.createdBy || localRec.recordedBy || agentName || '',
          isDeleted: Boolean(localRec.isDeleted),
          createdAtMs: preservedCreatedAtMs,
          updatedAtMs: getRecordUpdatedMs(localRec),
          updatedAt: iso,
          syncedAt: serverTimestamp(),
        };
        const docRef = doc(targetDb, 'teams', teamCode, 'listings', id);
        writeOps.push((batch) => batch.set(docRef, payload));
        pushedListings += 1;
        mergedPropsMap.set(id, {
          ...localRec,
          title: safeTitle,
          propertyCode: safeCode,
          township: safeTownship,
          ward: safeWard,
          createdAtMs: preservedCreatedAtMs,
          ownerId: preservedOwner,
          teamCode,
          updatedAt: iso,
          isLocalOnly: false,
          hasPendingWrites: false,
        });
      } else if (getRecordUpdatedMs(remoteRec) > getRecordUpdatedMs(localRec)) {
        pulledListings += 1;
        mergedPropsMap.set(id, remoteRec);
      } else {
        mergedPropsMap.set(id, localRec);
      }
    }
    for (const [id, remoteRec] of remoteListingsMap.entries()) {
      if (!localPropMap.has(id)) {
        pulledListings += 1;
        mergedPropsMap.set(id, remoteRec);
      }
    }

    // 5. Reconcile Follow-ups
    const normalizedLocalFollowups = localFollowups
      .filter((f) => isValidSafeId(f.id) && isValidSafeId(f.customerId))
      .map((f) => normalizeFollowupRecord(f, teamCode, agentName));
    const localFollowupMap = new Map(normalizedLocalFollowups.map((f) => [f.id, f]));

    let pushedFollowups = 0;
    let pulledFollowups = 0;
    const mergedFollowupsMap = new Map<string, Followup>();

    for (const [id, localRec] of localFollowupMap.entries()) {
      const remoteRec = remoteFollowupsMap.get(id);
      if (!remoteRec || getRecordUpdatedMs(localRec) > getRecordUpdatedMs(remoteRec)) {
        const preservedOwner = remoteRec
          ? remoteRec.ownerId
          : currentUid ||
            (localRec.ownerId && localRec.ownerId !== 'local_device'
              ? localRec.ownerId
              : 'local_device');
        const preservedCreatedAtMs = remoteRec ? remoteRec.createdAtMs : localRec.createdAtMs;
        const iso = ensureIsoTimestamp(localRec.updatedAt, localRec.updatedAtMs);
        const safeDueDate = localRec.dueDate.length >= 10 ? localRec.dueDate : iso.slice(0, 10);
        const safeSummary = localRec.summary || 'Follow-up';
        const safeCustomerName = localRec.customerName || 'Client';
        const payload = {
          id,
          teamCode,
          ownerId: preservedOwner,
          customerId: localRec.customerId,
          customerName: safeCustomerName,
          propertyId: localRec.propertyId,
          channel: localRec.channel,
          dueDate: safeDueDate,
          status: localRec.status,
          summary: safeSummary,
          outcomeNote: localRec.outcomeNote,
          createdBy: localRec.createdBy || agentName || '',
          isDeleted: Boolean(localRec.isDeleted),
          createdAtMs: preservedCreatedAtMs,
          updatedAtMs: getRecordUpdatedMs(localRec),
          updatedAt: iso,
          syncedAt: serverTimestamp(),
        };
        const docRef = doc(targetDb, 'teams', teamCode, 'followups', id);
        writeOps.push((batch) => batch.set(docRef, payload));
        pushedFollowups += 1;
        mergedFollowupsMap.set(id, {
          ...localRec,
          dueDate: safeDueDate,
          summary: safeSummary,
          customerName: safeCustomerName,
          createdAtMs: preservedCreatedAtMs,
          ownerId: preservedOwner,
          teamCode,
          updatedAt: iso,
          isLocalOnly: false,
          hasPendingWrites: false,
        });
      } else if (getRecordUpdatedMs(remoteRec) > getRecordUpdatedMs(localRec)) {
        pulledFollowups += 1;
        mergedFollowupsMap.set(id, remoteRec);
      } else {
        mergedFollowupsMap.set(id, localRec);
      }
    }
    for (const [id, remoteRec] of remoteFollowupsMap.entries()) {
      if (!localFollowupMap.has(id)) {
        pulledFollowups += 1;
        mergedFollowupsMap.set(id, remoteRec);
      }
    }

    // Commit pushed writes
    await commitBatchedWrites(targetDb, writeOps);
    void workspaceVerified;

    const syncedAt = new Date().toISOString();
    const summary: TeamSyncSummary = {
      teamCode,
      pushedListings,
      pulledListings,
      pushedClients,
      pulledClients,
      pushedFollowups,
      pulledFollowups,
      syncedAt,
    };

    const sortByUpdatedDesc = <T extends { updatedAt?: string; updatedAtMs?: number }>(arr: T[]) =>
      arr.sort((a, b) => getRecordUpdatedMs(b) - getRecordUpdatedMs(a));

    return {
      mergedCustomers: sortByUpdatedDesc(Array.from(mergedClientsMap.values())),
      mergedProperties: sortByUpdatedDesc(Array.from(mergedPropsMap.values())),
      mergedFollowups: Array.from(mergedFollowupsMap.values()).sort((a, b) =>
        a.dueDate.localeCompare(b.dueDate)
      ),
      summary,
    };
  } catch (err) {
    if (err instanceof TeamSyncError) throw err;
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
      if (!isCustomFirebase && !currentUid) {
        throw new TeamSyncError(
          'AUTH_REQUIRED',
          'Sign in with Google to sync with this Team Workspace.'
        );
      }
      throw new TeamSyncError(
        'INVALID_TEAM_PIN',
        'Permission denied — please verify your Team Code, Team PIN, or Firebase rules.'
      );
    }
    throw new TeamSyncError('SYNC_FAILED', msg || 'Team sync failed.');
  }
}

// --- Encrypted Offline Team Backup (.stmbackup.json) ---
interface EncryptedTeamBackupEnvelope {
  format: 'SANTHITMYAY_TEAM_BACKUP_V1';
  scheme: 'aes-gcm-v1' | 'sha256-ctr-v1';
  exportedAt: string;
  teamTag: string; // first 12 chars of hashTeamPin(teamCode, 'TAG') — never leaks raw teamCode/PIN
  counts: {
    clients: number;
    listings: number;
    followups: number;
  };
  salt: string;
  iv: string;
  ciphertext: string;
  mac?: string;
}

interface EncryptedTeamBackupPlaintext {
  teamCode: string;
  exportedAt: string;
  customers: Customer[];
  properties: Property[];
  followups: Followup[];
}

function getRandomBytes(len: number): Uint8Array {
  const bytes = new Uint8Array(len);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < len; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytes;
}

async function deriveAesKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  const cleanSalt = new Uint8Array(salt);
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: cleanSalt,
      iterations: 100000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

function xorCtrStream(data: Uint8Array, passphrase: string, salt: Uint8Array, iv: Uint8Array): Uint8Array {
  const out = new Uint8Array(data.length);
  const enc = new TextEncoder();
  const secretBytes = enc.encode(passphrase);
  let blockIndex = 0;
  for (let offset = 0; offset < data.length; offset += 32) {
    const counter = new Uint8Array([
      (blockIndex >>> 24) & 0xff,
      (blockIndex >>> 16) & 0xff,
      (blockIndex >>> 8) & 0xff,
      blockIndex & 0xff,
    ]);
    const blockInput = new Uint8Array(secretBytes.length + salt.length + iv.length + 4);
    blockInput.set(secretBytes, 0);
    blockInput.set(salt, secretBytes.length);
    blockInput.set(iv, secretBytes.length + salt.length);
    blockInput.set(counter, secretBytes.length + salt.length + iv.length);
    const keystream = sha256BytesPure(blockInput);
    for (let j = 0; j < 32 && offset + j < data.length; j++) {
      out[offset + j] = data[offset + j] ^ keystream[j];
    }
    blockIndex += 1;
  }
  return out;
}

function computeXorMac(passphrase: string, salt: Uint8Array, iv: Uint8Array, cipher: Uint8Array): string {
  const enc = new TextEncoder();
  const secretBytes = enc.encode(`MAC:${passphrase}:`);
  const input = new Uint8Array(secretBytes.length + salt.length + iv.length + cipher.length);
  input.set(secretBytes, 0);
  input.set(salt, secretBytes.length);
  input.set(iv, secretBytes.length + salt.length);
  input.set(cipher, secretBytes.length + salt.length + iv.length);
  return bytesToHex(sha256BytesPure(input));
}

export async function createEncryptedTeamBackupPayload(params: {
  teamCode: string;
  teamPin: string;
  customers: Customer[];
  properties: Property[];
  followups: Followup[];
}): Promise<{ filename: string; jsonContent: string; envelope: EncryptedTeamBackupEnvelope }> {
  const teamCode = normalizeTeamCode(params.teamCode);
  if (!isValidTeamCode(teamCode)) {
    throw new TeamSyncError(
      'INVALID_TEAM_CODE',
      'Team Code must be 3-64 characters using A-Z, 0-9, hyphens, or underscores.'
    );
  }
  const cleanPin = (params.teamPin ?? '').trim();
  const passphrase = `STM_BK_V1::${teamCode}::${cleanPin}`;
  const exportedAt = new Date().toISOString();

  const normalizedClients = params.customers.map((c) => normalizeCustomerRecord(c, teamCode));
  const normalizedListings = params.properties.map((p) => normalizePropertyRecord(p, teamCode));
  const normalizedFollowups = params.followups.map((f) => normalizeFollowupRecord(f, teamCode));

  const plaintextPayload: EncryptedTeamBackupPlaintext = {
    teamCode,
    exportedAt,
    customers: normalizedClients,
    properties: normalizedListings,
    followups: normalizedFollowups,
  };

  const plainBytes = new TextEncoder().encode(JSON.stringify(plaintextPayload));
  const salt = getRandomBytes(16);
  const iv = getRandomBytes(12);
  const teamTag = (await hashTeamPin(teamCode, cleanPin)).slice(0, 12);

  let scheme: EncryptedTeamBackupEnvelope['scheme'] = 'sha256-ctr-v1';
  let cipherBytes: Uint8Array;
  let mac: string | undefined;

  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const aesKey = await deriveAesKey(passphrase, salt);
      const encryptedBuf = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv: new Uint8Array(iv) },
        aesKey,
        plainBytes
      );
      scheme = 'aes-gcm-v1';
      cipherBytes = new Uint8Array(encryptedBuf);
    } catch {
      cipherBytes = xorCtrStream(plainBytes, passphrase, salt, iv);
      mac = computeXorMac(passphrase, salt, iv, cipherBytes);
    }
  } else {
    cipherBytes = xorCtrStream(plainBytes, passphrase, salt, iv);
    mac = computeXorMac(passphrase, salt, iv, cipherBytes);
  }

  const envelope: EncryptedTeamBackupEnvelope = {
    format: 'SANTHITMYAY_TEAM_BACKUP_V1',
    scheme,
    exportedAt,
    teamTag,
    counts: {
      clients: normalizedClients.filter((c) => !c.isDeleted).length,
      listings: normalizedListings.filter((p) => !p.isDeleted).length,
      followups: normalizedFollowups.filter((f) => !f.isDeleted).length,
    },
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(cipherBytes),
    ...(mac ? { mac } : {}),
  };

  const datePart = exportedAt.slice(0, 10);
  return {
    filename: `santhitmyay-team-${teamCode}-${datePart}.stmbackup.json`,
    jsonContent: JSON.stringify(envelope, null, 2),
    envelope,
  };
}

export function triggerFileDownload(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function importEncryptedTeamBackup(params: {
  fileText: string;
  teamCode: string;
  teamPin: string;
  existingCustomers: Customer[];
  existingProperties: Property[];
  existingFollowups: Followup[];
}): Promise<{
  mergedCustomers: Customer[];
  mergedProperties: Property[];
  mergedFollowups: Followup[];
  stats: EncryptedBackupImportStats;
}> {
  const teamCode = normalizeTeamCode(params.teamCode);
  if (!isValidTeamCode(teamCode)) {
    throw new TeamSyncError(
      'INVALID_TEAM_CODE',
      'Team Code must be 3-64 characters using A-Z, 0-9, hyphens, or underscores.'
    );
  }

  let envelope: EncryptedTeamBackupEnvelope;
  try {
    const parsed = JSON.parse(params.fileText) as Partial<EncryptedTeamBackupEnvelope>;
    if (
      parsed?.format !== 'SANTHITMYAY_TEAM_BACKUP_V1' ||
      !parsed.salt ||
      !parsed.iv ||
      !parsed.ciphertext
    ) {
      throw new Error('bad format');
    }
    envelope = parsed as EncryptedTeamBackupEnvelope;
  } catch {
    throw new TeamSyncError(
      'INVALID_BACKUP_FORMAT',
      'The selected file is not a valid encrypted San Thit Myay team backup.'
    );
  }

  const cleanPin = (params.teamPin ?? '').trim();
  const passphrase = `STM_BK_V1::${teamCode}::${cleanPin}`;
  const salt = base64ToBytes(envelope.salt);
  const iv = base64ToBytes(envelope.iv);
  const cipherBytes = base64ToBytes(envelope.ciphertext);

  let decryptedJson: string;
  try {
    if (envelope.scheme === 'aes-gcm-v1') {
      if (typeof crypto === 'undefined' || !crypto.subtle) {
        throw new TeamSyncError(
          'WRONG_TEAM_KEY',
          'Web Crypto AES-GCM decryption is unavailable in this browser context.'
        );
      }
      const aesKey = await deriveAesKey(passphrase, salt);
      const plainBuf = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: new Uint8Array(iv) },
        aesKey,
        new Uint8Array(cipherBytes)
      );
      decryptedJson = new TextDecoder().decode(plainBuf);
    } else {
      const expectedMac = computeXorMac(passphrase, salt, iv, cipherBytes);
      if (!envelope.mac || envelope.mac !== expectedMac) {
        throw new Error('MAC mismatch');
      }
      const plainBytes = xorCtrStream(cipherBytes, passphrase, salt, iv);
      decryptedJson = new TextDecoder().decode(plainBytes);
    }
  } catch {
    throw new TeamSyncError(
      'WRONG_TEAM_KEY',
      'Wrong Team Code or Team PIN — backup decryption failed.'
    );
  }

  let parsedPayload: EncryptedTeamBackupPlaintext;
  try {
    parsedPayload = JSON.parse(decryptedJson) as EncryptedTeamBackupPlaintext;
    if (normalizeTeamCode(parsedPayload.teamCode) !== teamCode) {
      throw new Error('Team code mismatch');
    }
  } catch {
    throw new TeamSyncError(
      'WRONG_TEAM_KEY',
      'Wrong Team Code or Team PIN — backup verification failed.'
    );
  }

  const incomingClients = (Array.isArray(parsedPayload.customers) ? parsedPayload.customers : [])
    .filter((c) => c && isValidSafeId(c.id))
    .map((c) => normalizeCustomerRecord(c, teamCode));
  const incomingListings = (Array.isArray(parsedPayload.properties) ? parsedPayload.properties : [])
    .filter((p) => p && isValidSafeId(p.id))
    .map((p) => normalizePropertyRecord(p, teamCode));
  const incomingFollowups = (Array.isArray(parsedPayload.followups) ? parsedPayload.followups : [])
    .filter((f) => f && isValidSafeId(f.id))
    .map((f) => normalizeFollowupRecord(f, teamCode));

  const clientMerge = mergeRecordsByTimestamp(
    params.existingCustomers.map((c) => normalizeCustomerRecord(c, teamCode)),
    incomingClients
  );
  const listingMerge = mergeRecordsByTimestamp(
    params.existingProperties.map((p) => normalizePropertyRecord(p, teamCode)),
    incomingListings
  );
  const followupMerge = mergeRecordsByTimestamp(
    params.existingFollowups.map((f) => normalizeFollowupRecord(f, teamCode)),
    incomingFollowups
  );

  return {
    mergedCustomers: clientMerge.merged,
    mergedProperties: listingMerge.merged,
    mergedFollowups: followupMerge.merged.sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    stats: {
      teamCode,
      addedClients: clientMerge.added,
      updatedClients: clientMerge.updated,
      skippedNewerClients: clientMerge.skippedNewerLocal,
      addedListings: listingMerge.added,
      updatedListings: listingMerge.updated,
      skippedNewerListings: listingMerge.skippedNewerLocal,
      addedFollowups: followupMerge.added,
      updatedFollowups: followupMerge.updated,
      skippedNewerFollowups: followupMerge.skippedNewerLocal,
    },
  };
}
