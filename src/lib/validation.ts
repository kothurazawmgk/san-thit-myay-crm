import type {
  ClientType,
  CommissionRate,
  CustomerInput,
  FacingDirection,
  FollowupChannel,
  FollowupInput,
  FollowupStatus,
  LandType,
  LeadSource,
  LeadStage,
  ListingMode,
  PropertyCategory,
  PropertyInput,
  PropertyStatus,
  TeamMemberInput,
  TeamMemberStatus,
  TeamRole,
} from '../types/crm';

/**
 * Validation constants synchronized verbatim with firebase-blueprint.json and firestore.rules.
 */
export const FIELD_LIMITS = {
  ID_MAX: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  DISPLAY_NAME_MAX: 120,
  AGENCY_NAME_MAX: 120,
  PHONE_MIN: 3,
  PHONE_MAX: 32,
  EMAIL_MAX: 120,
  SECONDARY_CONTACT_MAX: 80,
  TOWNSHIP_MAX: 80,
  WARD_MAX: 80,
  DATE_MAX: 20,
  CUSTOMER_NOTES_MAX: 1200,
  PROPERTY_TITLE_MAX: 140,
  PROPERTY_CODE_MAX: 60,
  AREA_SIZE_MAX: 60,
  PROPERTY_DESC_MAX: 1500,
  MAP_ADDRESS_MAX: 240,
  MAX_PHOTOS_PER_PROPERTY: 12,
  FOLLOWUP_SUMMARY_MAX: 300,
  FOLLOWUP_OUTCOME_MAX: 800,
  TEAM_NOTES_MAX: 500,
  BUDGET_MAX: 10000000,
  SQUARE_FEET_MAX: 120,
  PRICE_PER_SQFT_MAX: 120,
  BEDROOMS_MAX: 50,
  TEAM_CODE_MIN: 3,
  TEAM_CODE_MAX: 64,
  TEAM_CODE_PATTERN: /^[A-Z0-9_-]+$/,
} as const;

export const CLIENT_TYPES: ClientType[] = ['buyer', 'tenant', 'owner', 'investor', 'agent'];
export const LEAD_STAGES: LeadStage[] = [
  'new',
  'contacted',
  'site_visit',
  'negotiation',
  'closed_won',
  'co_broker',
  'lost',
];
export const PROPERTY_CATEGORIES: PropertyCategory[] = [
  'condo',
  'villa',
  'land',
  'apartment',
  'commercial',
];
export const LAND_TYPES: Exclude<LandType, ''>[] = [
  'grant',
  'grant_owner_name',
  'permit',
  'village_land',
  'freehold',
  'farmland',
  'other',
];
export const ALLOWED_LAND_TYPES: LandType[] = ['', ...LAND_TYPES];
export const FACING_DIRECTIONS: Exclude<FacingDirection, ''>[] = [
  'east',
  'west',
  'south',
  'north',
];
export const ALLOWED_FACING_DIRECTIONS: FacingDirection[] = ['', ...FACING_DIRECTIONS];
export const COMMISSION_RATES: Exclude<CommissionRate, ''>[] = [
  '1%',
  '2%',
  '3%',
  '4%',
  '5%',
  'one_month',
];
export const ALLOWED_COMMISSION_RATES: CommissionRate[] = ['', ...COMMISSION_RATES];
export const LEAD_SOURCES: LeadSource[] = [
  'facebook',
  'phone',
  'referral',
  'walk_in',
  'website',
];
export const LISTING_MODES: ListingMode[] = ['sale', 'rent'];
export const PROPERTY_STATUSES: PropertyStatus[] = ['available', 'reserved', 'sold'];
export const FOLLOWUP_CHANNELS: FollowupChannel[] = ['call', 'site_visit', 'viber', 'meeting'];
export const FOLLOWUP_STATUSES: FollowupStatus[] = ['pending', 'completed', 'cancelled'];
export const TEAM_ROLES: TeamRole[] = ['agent', 'admin'];
export const TEAM_STATUSES: TeamMemberStatus[] = ['active', 'inactive'];

export function generateSafeDocId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'rec';
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
  const id = `${cleanPrefix}_${rand}`;
  return id.slice(0, FIELD_LIMITS.ID_MAX);
}

export function isValidSafeId(id: string): boolean {
  return id.length >= 1 && id.length <= FIELD_LIMITS.ID_MAX && FIELD_LIMITS.ID_PATTERN.test(id);
}

export function normalizeTeamCode(raw: string): string {
  return (raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '-')
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, FIELD_LIMITS.TEAM_CODE_MAX);
}

export function isValidTeamCode(code: string): boolean {
  return (
    code.length >= FIELD_LIMITS.TEAM_CODE_MIN &&
    code.length <= FIELD_LIMITS.TEAM_CODE_MAX &&
    FIELD_LIMITS.TEAM_CODE_PATTERN.test(code)
  );
}

function clampString(value: string, maxLen: number): string {
  return (value ?? '').trim().slice(0, maxLen);
}

function clampNumber(value: number, min: number, max: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

export function sanitizeCustomerInput(input: CustomerInput): CustomerInput {
  return {
    name: clampString(input.name, FIELD_LIMITS.DISPLAY_NAME_MAX),
    phone: clampString(input.phone, FIELD_LIMITS.PHONE_MAX),
    email: clampString(input.email ?? '', FIELD_LIMITS.EMAIL_MAX),
    secondaryContact: clampString(input.secondaryContact, FIELD_LIMITS.SECONDARY_CONTACT_MAX),
    clientType: CLIENT_TYPES.includes(input.clientType) ? input.clientType : 'buyer',
    stage: LEAD_STAGES.includes(input.stage) ? input.stage : 'new',
    budgetLakhs: clampNumber(input.budgetLakhs, 0, FIELD_LIMITS.BUDGET_MAX),
    preferredTownship: clampString(input.preferredTownship, FIELD_LIMITS.TOWNSHIP_MAX),
    ward: clampString(input.ward ?? '', FIELD_LIMITS.WARD_MAX),
    propertyInterest: PROPERTY_CATEGORIES.includes(input.propertyInterest)
      ? input.propertyInterest
      : 'condo',
    source: LEAD_SOURCES.includes(input.source) ? input.source : 'phone',
    nextFollowupDate: clampString(input.nextFollowupDate, FIELD_LIMITS.DATE_MAX),
    notes: clampString(input.notes, FIELD_LIMITS.CUSTOMER_NOTES_MAX),
  };
}

export function validateCustomerInput(input: CustomerInput): string | null {
  const clean = sanitizeCustomerInput(input);
  if (clean.name.length < 1) return 'NAME_REQUIRED';
  if (clean.phone.length < FIELD_LIMITS.PHONE_MIN) return 'PHONE_REQUIRED';
  if (clean.email.length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.email)) {
    return 'EMAIL_INVALID';
  }
  return null;
}

export function sanitizePropertyInput(input: PropertyInput): PropertyInput {
  const cleanRecordedByMemberId = clampString(
    input.recordedByMemberId ?? '',
    FIELD_LIMITS.ID_MAX
  );
  return {
    title: clampString(input.title, FIELD_LIMITS.PROPERTY_TITLE_MAX),
    propertyCode: clampString(input.propertyCode ?? '', FIELD_LIMITS.PROPERTY_CODE_MAX),
    propertyType: PROPERTY_CATEGORIES.includes(input.propertyType)
      ? input.propertyType
      : 'condo',
    landType: ALLOWED_LAND_TYPES.includes(input.landType) ? input.landType : '',
    facing: ALLOWED_FACING_DIRECTIONS.includes(input.facing) ? input.facing : '',
    listingMode: LISTING_MODES.includes(input.listingMode) ? input.listingMode : 'sale',
    priceLakhs: clampNumber(input.priceLakhs, 0, FIELD_LIMITS.BUDGET_MAX),
    commissionRate: ALLOWED_COMMISSION_RATES.includes(input.commissionRate)
      ? input.commissionRate
      : '',
    township: clampString(input.township, FIELD_LIMITS.TOWNSHIP_MAX),
    ward: clampString(input.ward ?? '', FIELD_LIMITS.WARD_MAX),
    areaSize: clampString(input.areaSize, FIELD_LIMITS.AREA_SIZE_MAX),
    squareFeet: clampString(String(input.squareFeet ?? ''), FIELD_LIMITS.SQUARE_FEET_MAX),
    pricePerSqft: clampString(String(input.pricePerSqft ?? ''), FIELD_LIMITS.PRICE_PER_SQFT_MAX),
    bedrooms: clampNumber(input.bedrooms, 0, FIELD_LIMITS.BEDROOMS_MAX),
    sellerName: clampString(input.sellerName, FIELD_LIMITS.DISPLAY_NAME_MAX),
    sellerPhone: clampString(input.sellerPhone, FIELD_LIMITS.PHONE_MAX),
    status: PROPERTY_STATUSES.includes(input.status) ? input.status : 'available',
    description: clampString(input.description, FIELD_LIMITS.PROPERTY_DESC_MAX),
    recordedBy: clampString(input.recordedBy ?? '', FIELD_LIMITS.DISPLAY_NAME_MAX),
    recordedByMemberId:
      cleanRecordedByMemberId && isValidSafeId(cleanRecordedByMemberId)
        ? cleanRecordedByMemberId
        : '',
    latitude: clampNumber(input.latitude ?? 0, -90, 90),
    longitude: clampNumber(input.longitude ?? 0, -180, 180),
    mapAddress: clampString(input.mapAddress ?? '', FIELD_LIMITS.MAP_ADDRESS_MAX),
    photoCount: clampNumber(input.photoCount ?? 0, 0, FIELD_LIMITS.MAX_PHOTOS_PER_PROPERTY),
  };
}

export function validatePropertyInput(input: PropertyInput): string | null {
  const clean = sanitizePropertyInput(input);
  if (clean.title.length < 1) return 'TITLE_REQUIRED';
  if (clean.propertyCode.length < 1) return 'PROPERTY_CODE_REQUIRED';
  if (clean.township.length < 1) return 'TOWNSHIP_REQUIRED';
  if (clean.ward.length < 1) return 'WARD_REQUIRED';
  return null;
}

export function sanitizeFollowupInput(input: FollowupInput): FollowupInput {
  const cleanPropId = clampString(input.propertyId, FIELD_LIMITS.ID_MAX);
  return {
    customerId: clampString(input.customerId, FIELD_LIMITS.ID_MAX),
    customerName: clampString(input.customerName, FIELD_LIMITS.DISPLAY_NAME_MAX),
    propertyId: cleanPropId && isValidSafeId(cleanPropId) ? cleanPropId : '',
    channel: FOLLOWUP_CHANNELS.includes(input.channel) ? input.channel : 'call',
    dueDate: clampString(input.dueDate, FIELD_LIMITS.DATE_MAX),
    status: FOLLOWUP_STATUSES.includes(input.status) ? input.status : 'pending',
    summary: clampString(input.summary, FIELD_LIMITS.FOLLOWUP_SUMMARY_MAX),
    outcomeNote: clampString(input.outcomeNote, FIELD_LIMITS.FOLLOWUP_OUTCOME_MAX),
  };
}

export function validateFollowupInput(input: FollowupInput): string | null {
  const clean = sanitizeFollowupInput(input);
  if (!isValidSafeId(clean.customerId)) return 'CUSTOMER_REQUIRED';
  if (clean.customerName.length < 1) return 'CUSTOMER_REQUIRED';
  if (clean.dueDate.length < 10) return 'DATE_REQUIRED';
  if (clean.summary.length < 1) return 'SUMMARY_REQUIRED';
  return null;
}

export function sanitizeTeamMemberInput(input: TeamMemberInput): TeamMemberInput {
  const cleanUid = clampString(input.linkedUid ?? '', FIELD_LIMITS.ID_MAX);
  return {
    name: clampString(input.name, FIELD_LIMITS.DISPLAY_NAME_MAX),
    phone: clampString(input.phone ?? '', FIELD_LIMITS.PHONE_MAX),
    email: clampString(input.email ?? '', FIELD_LIMITS.EMAIL_MAX),
    role: TEAM_ROLES.includes(input.role) ? input.role : 'agent',
    status: TEAM_STATUSES.includes(input.status) ? input.status : 'active',
    linkedUid: cleanUid && isValidSafeId(cleanUid) ? cleanUid : '',
    notes: clampString(input.notes ?? '', FIELD_LIMITS.TEAM_NOTES_MAX),
  };
}

export function validateTeamMemberInput(input: TeamMemberInput): string | null {
  const clean = sanitizeTeamMemberInput(input);
  if (clean.name.length < 1) return 'NAME_REQUIRED';
  if (clean.email.length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.email)) {
    return 'EMAIL_INVALID';
  }
  return null;
}

export function getTodayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysISO(days: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + days);
  const year = dt.getFullYear();
  const month = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
