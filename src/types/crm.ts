export type Language = 'my' | 'en';

export type ClientType = 'buyer' | 'tenant' | 'owner' | 'investor' | 'agent';

export type LeadStage =
  | 'new'
  | 'contacted'
  | 'site_visit'
  | 'negotiation'
  | 'closed_won'
  | 'co_broker'
  | 'lost';

export type PropertyCategory =
  | 'condo'
  | 'villa'
  | 'land'
  | 'apartment'
  | 'commercial';

export type LandType =
  | ''
  | 'grant'
  | 'grant_owner_name'
  | 'permit'
  | 'village_land'
  | 'freehold'
  | 'farmland'
  | 'other';

export type FacingDirection = '' | 'east' | 'west' | 'south' | 'north';

export type CommissionRate = '' | '1%' | '2%' | '3%' | '4%' | '5%' | 'one_month';

export type LeadSource =
  | 'facebook'
  | 'phone'
  | 'referral'
  | 'walk_in'
  | 'website';

export type ListingMode = 'sale' | 'rent';

export type PropertyStatus = 'available' | 'reserved' | 'sold';

export type FollowupChannel = 'call' | 'site_visit' | 'viber' | 'meeting';

export type FollowupStatus = 'pending' | 'completed' | 'cancelled';

export type TeamRole = 'admin' | 'agent';

export type TeamMemberStatus = 'active' | 'inactive';

export type ActiveTab =
  | 'overview'
  | 'customers'
  | 'followups'
  | 'properties'
  | 'team'
  | 'sync'
  | 'about';

export interface Customer {
  id: string;
  ownerId: string;
  name: string;
  phone: string;
  email: string;
  secondaryContact: string;
  clientType: ClientType;
  stage: LeadStage;
  budgetLakhs: number;
  preferredTownship: string;
  ward: string;
  propertyInterest: PropertyCategory;
  source: LeadSource;
  nextFollowupDate: string; // YYYY-MM-DD or ''
  notes: string;
  createdAtMs: number;
  updatedAtMs: number;
  updatedAt?: string; // ISO-8601 timestamp for offline-first & team sync conflict resolution
  teamCode?: string;
  createdBy?: string;
  isDeleted?: boolean;
  hasPendingWrites?: boolean;
  isLocalOnly?: boolean;
}

export interface Property {
  id: string;
  ownerId: string;
  title: string;
  propertyCode: string;
  propertyType: PropertyCategory;
  landType: LandType;
  facing: FacingDirection;
  listingMode: ListingMode;
  priceLakhs: number;
  commissionRate: CommissionRate;
  township: string;
  ward: string;
  areaSize: string;
  squareFeet: string;
  pricePerSqft: string;
  bedrooms: number;
  sellerName: string;
  sellerPhone: string;
  status: PropertyStatus;
  description: string;
  recordedBy: string;
  recordedByMemberId: string;
  latitude: number;
  longitude: number;
  mapAddress: string;
  photoCount: number;
  createdAtMs: number;
  updatedAtMs: number;
  updatedAt?: string; // ISO-8601 timestamp for offline-first & team sync conflict resolution
  teamCode?: string;
  createdBy?: string;
  isDeleted?: boolean;
  hasPendingWrites?: boolean;
  isLocalOnly?: boolean;
}

export interface Followup {
  id: string;
  ownerId: string;
  customerId: string;
  customerName: string;
  propertyId: string;
  channel: FollowupChannel;
  dueDate: string; // YYYY-MM-DD
  status: FollowupStatus;
  summary: string;
  outcomeNote: string;
  createdAtMs: number;
  updatedAtMs: number;
  updatedAt?: string; // ISO-8601 timestamp for offline-first & team sync conflict resolution
  teamCode?: string;
  createdBy?: string;
  isDeleted?: boolean;
  hasPendingWrites?: boolean;
  isLocalOnly?: boolean;
}

export type CustomerInput = Omit<
  Customer,
  | 'id'
  | 'ownerId'
  | 'createdAtMs'
  | 'updatedAtMs'
  | 'updatedAt'
  | 'teamCode'
  | 'createdBy'
  | 'isDeleted'
  | 'hasPendingWrites'
  | 'isLocalOnly'
>;

export type PropertyInput = Omit<
  Property,
  | 'id'
  | 'ownerId'
  | 'createdAtMs'
  | 'updatedAtMs'
  | 'updatedAt'
  | 'teamCode'
  | 'createdBy'
  | 'isDeleted'
  | 'hasPendingWrites'
  | 'isLocalOnly'
>;

export interface TeamMember {
  id: string;
  ownerId: string;
  name: string;
  phone: string;
  email: string;
  role: TeamRole;
  status: TeamMemberStatus;
  linkedUid: string;
  notes: string;
  createdAtMs: number;
  updatedAtMs: number;
  hasPendingWrites?: boolean;
  isLocalOnly?: boolean;
}

export interface AdminRecord {
  userId: string;
  email: string;
  displayName: string;
  addedBy: string;
  createdAtMs: number;
}

export interface AgentProfileRecord {
  uid: string;
  displayName: string;
  agencyName: string;
  phone: string;
  language: Language;
  updatedAtMs: number;
}

export type TeamMemberInput = Omit<
  TeamMember,
  'id' | 'ownerId' | 'createdAtMs' | 'updatedAtMs' | 'hasPendingWrites' | 'isLocalOnly'
>;

export type FollowupInput = Omit<
  Followup,
  | 'id'
  | 'ownerId'
  | 'createdAtMs'
  | 'updatedAtMs'
  | 'updatedAt'
  | 'teamCode'
  | 'createdBy'
  | 'isDeleted'
  | 'hasPendingWrites'
  | 'isLocalOnly'
>;

export interface FirebaseCustomConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

export interface TeamSyncSettings {
  teamCode: string;
  teamPin: string;
  agentName: string;
  customFirebaseEnabled: boolean;
  customFirebaseConfig: FirebaseCustomConfig;
}

export type TeamSyncStatus = 'offline' | 'idle' | 'syncing' | 'synced' | 'error';

export interface TeamSyncSummary {
  teamCode: string;
  pushedListings: number;
  pulledListings: number;
  pushedClients: number;
  pulledClients: number;
  pushedFollowups: number;
  pulledFollowups: number;
  syncedAt: string;
}

export interface EncryptedBackupImportStats {
  teamCode: string;
  addedClients: number;
  updatedClients: number;
  skippedNewerClients: number;
  addedListings: number;
  updatedListings: number;
  skippedNewerListings: number;
  addedFollowups: number;
  updatedFollowups: number;
  skippedNewerFollowups: number;
}
