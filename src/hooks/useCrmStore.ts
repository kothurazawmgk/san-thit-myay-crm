import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  setFirestoreNetworkEnabled,
  signInWithGoogle,
  signOutUser,
} from '../lib/firebase';
import { buildMyanmarSampleData } from '../lib/sampleData';
import {
  deletePropertyPhotos,
  getAllPropertyPhotoMap,
  savePropertyPhotos,
  type StoredPropertyPhoto,
} from '../lib/photoStore';
import {
  FIELD_LIMITS,
  generateSafeDocId,
  isValidSafeId,
  sanitizeCustomerInput,
  sanitizeFollowupInput,
  sanitizePropertyInput,
  sanitizeTeamMemberInput,
} from '../lib/validation';
import type {
  AdminRecord,
  AgentProfileRecord,
  Customer,
  CustomerInput,
  Followup,
  FollowupInput,
  FollowupStatus,
  LeadStage,
  Property,
  PropertyInput,
  PropertyStatus,
  TeamMember,
  TeamMemberInput,
  TeamMemberStatus,
  TeamRole,
} from '../types/crm';
import { useOnlineStatus } from './useOnlineStatus';

const LOCAL_STORAGE_KEY = 'santhitmyay_crm_offline_store_v1';
const BRAND_STORAGE_KEY = 'santhitmyay_brand_name_v1';
const SUPER_ADMIN_EMAIL = 'kothurazawmgk@gmail.com';

interface LocalStoreData {
  customers: Customer[];
  properties: Property[];
  followups: Followup[];
  teamMembers: TeamMember[];
}

function readLocalStore(): LocalStoreData {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return { customers: [], properties: [], followups: [], teamMembers: [] };
    const parsed = JSON.parse(raw) as Partial<LocalStoreData>;
    return {
      customers: Array.isArray(parsed.customers)
        ? parsed.customers.map((c) => ({
            ...c,
            email: String(c.email ?? ''),
            ward: String(c.ward ?? ''),
          }))
        : [],
      properties: Array.isArray(parsed.properties)
        ? parsed.properties.map((p) => ({
            ...p,
            propertyCode: String(p.propertyCode ?? ''),
            ward: String(p.ward ?? ''),
            landType: p.landType ?? '',
            facing: p.facing ?? '',
            commissionRate: p.commissionRate ?? '',
            squareFeet: p.squareFeet ? String(p.squareFeet) : '',
            pricePerSqft: p.pricePerSqft ? String(p.pricePerSqft) : '',
            recordedBy: String(p.recordedBy ?? ''),
            recordedByMemberId: String(p.recordedByMemberId ?? ''),
            latitude: Number(p.latitude ?? 0),
            longitude: Number(p.longitude ?? 0),
            mapAddress: String(p.mapAddress ?? ''),
            photoCount: Number(p.photoCount ?? 0),
          }))
        : [],
      followups: Array.isArray(parsed.followups) ? parsed.followups : [],
      teamMembers: Array.isArray(parsed.teamMembers) ? parsed.teamMembers : [],
    };
  } catch {
    return { customers: [], properties: [], followups: [], teamMembers: [] };
  }
}

function writeLocalStore(data: LocalStoreData) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

function tsToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  if (val && typeof val === 'object' && 'seconds' in val) {
    const secs = (val as { seconds?: number }).seconds;
    if (typeof secs === 'number') return secs * 1000;
  }
  return Date.now();
}

export function useCrmStore() {
  const browserOnline = useOnlineStatus();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [simulatedOffline, setSimulatedOffline] = useState(false);
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [isSyncingLocal, setIsSyncingLocal] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const [cloudCustomers, setCloudCustomers] = useState<Customer[]>([]);
  const [cloudProperties, setCloudProperties] = useState<Property[]>([]);
  const [cloudFollowups, setCloudFollowups] = useState<Followup[]>([]);
  const [cloudTeamMembers, setCloudTeamMembers] = useState<TeamMember[]>([]);
  const [cloudTeamDirectory, setCloudTeamDirectory] = useState<TeamMember[]>([]);
  const [cloudAdmins, setCloudAdmins] = useState<AdminRecord[]>([]);
  const [cloudAgentProfiles, setCloudAgentProfiles] = useState<AgentProfileRecord[]>([]);

  const [hasAdminDoc, setHasAdminDoc] = useState(false);
  const [adminCheckReady, setAdminCheckReady] = useState(false);
  const [adminViewScope, setAdminViewScope] = useState<'all' | 'mine'>('all');

  const [localStore, setLocalStore] = useState<LocalStoreData>(() => readLocalStore());
  const [brandName, setBrandName] = useState<string>(() => {
    try {
      return localStorage.getItem(BRAND_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [hasCloudProfile, setHasCloudProfile] = useState(false);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const ensuredProfileUidsRef = useRef<Set<string>>(new Set());
  const [propertyPhotosMap, setPropertyPhotosMap] = useState<
    Record<string, StoredPropertyPhoto[]>
  >({});

  useEffect(() => {
    void getAllPropertyPhotoMap().then((map) => setPropertyPhotosMap(map));
  }, []);

  const isEffectivelyOnline = browserOnline && !simulatedOffline;

  // Propagate fatal Firestore errors to ErrorBoundary via render throw if triggered
  if (fatalError) {
    throw fatalError;
  }

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setCloudCustomers([]);
        setCloudProperties([]);
        setCloudFollowups([]);
        setCloudTeamMembers([]);
        setCloudTeamDirectory([]);
        setCloudAdmins([]);
        setCloudAgentProfiles([]);
        setHasAdminDoc(false);
        setAdminCheckReady(false);
        setHasCloudProfile(false);
        setProfileLoaded(false);
        setLoadingCloud(false);
      }
    });
    return unsubscribe;
  }, []);

  const uid = user?.uid ?? null;
  const isSuperAdmin = Boolean(
    user && user.emailVerified && user.email?.toLowerCase() === SUPER_ADMIN_EMAIL
  );
  const isAdmin = isSuperAdmin || (Boolean(user?.emailVerified) && hasAdminDoc);

  // Check if current signed-in user has a trusted /admins/{uid} doc
  useEffect(() => {
    if (!authReady || !uid) return;
    if (isSuperAdmin) {
      setAdminCheckReady(true);
    }
    const unsubAdminSelf = onSnapshot(
      doc(db, 'admins', uid),
      (snap) => {
        setHasAdminDoc(snap.exists());
        setAdminCheckReady(true);
      },
      () => {
        setHasAdminDoc(false);
        setAdminCheckReady(true);
      }
    );
    return () => unsubAdminSelf();
  }, [authReady, uid, isSuperAdmin]);

  // Attach live offline-cached Firestore snapshots ONLY when authenticated
  useEffect(() => {
    if (!authReady || !uid || !adminCheckReady) return;
    setLoadingCloud(true);

    let loadedCount = 0;
    const markLoaded = (fromCache: boolean) => {
      loadedCount += 1;
      if (loadedCount >= 3) setLoadingCloud(false);
      if (!fromCache) setLastSyncedAt(Date.now());
    };

    const useAgencyScope = isAdmin && adminViewScope === 'all';

    const customersQuery = useAgencyScope
      ? query(collection(db, 'customers'), limit(200))
      : query(collection(db, 'customers'), where('ownerId', '==', uid), limit(150));
    const propertiesQuery = useAgencyScope
      ? query(collection(db, 'properties'), limit(200))
      : query(collection(db, 'properties'), where('ownerId', '==', uid), limit(150));
    const followupsQuery = useAgencyScope
      ? query(collection(db, 'followups'), limit(250))
      : query(collection(db, 'followups'), where('ownerId', '==', uid), limit(200));

    const unsubCustomers = onSnapshot(
      customersQuery,
      { includeMetadataChanges: true },
      (snapshot) => {
        const items: Customer[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? uid),
            name: String(data.name ?? ''),
            phone: String(data.phone ?? ''),
            email: String(data.email ?? ''),
            secondaryContact: String(data.secondaryContact ?? ''),
            clientType: data.clientType ?? 'buyer',
            stage: data.stage ?? 'new',
            budgetLakhs: Number(data.budgetLakhs ?? 0),
            preferredTownship: String(data.preferredTownship ?? ''),
            ward: String(data.ward ?? ''),
            propertyInterest: data.propertyInterest ?? 'condo',
            source: data.source ?? 'phone',
            nextFollowupDate: String(data.nextFollowupDate ?? ''),
            notes: String(data.notes ?? ''),
            createdAtMs: tsToMs(data.createdAt),
            updatedAtMs: tsToMs(data.updatedAt),
            hasPendingWrites: d.metadata.hasPendingWrites,
          };
        });
        items.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
        setCloudCustomers(items);
        markLoaded(snapshot.metadata.fromCache);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'customers');
        } catch (wrapped) {
          setFatalError(wrapped as Error);
        }
      }
    );

    const unsubProperties = onSnapshot(
      propertiesQuery,
      { includeMetadataChanges: true },
      (snapshot) => {
        const items: Property[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? uid),
            title: String(data.title ?? ''),
            propertyCode: String(data.propertyCode ?? ''),
            propertyType: data.propertyType ?? 'condo',
            landType: data.landType ?? '',
            facing: data.facing ?? '',
            listingMode: data.listingMode ?? 'sale',
            priceLakhs: Number(data.priceLakhs ?? 0),
            commissionRate: data.commissionRate ?? '',
            township: String(data.township ?? ''),
            ward: String(data.ward ?? ''),
            areaSize: String(data.areaSize ?? ''),
            squareFeet:
              data.squareFeet !== undefined && data.squareFeet !== null && data.squareFeet !== 0
                ? String(data.squareFeet)
                : '',
            pricePerSqft:
              data.pricePerSqft !== undefined && data.pricePerSqft !== null && data.pricePerSqft !== 0
                ? String(data.pricePerSqft)
                : '',
            bedrooms: Number(data.bedrooms ?? 0),
            sellerName: String(data.sellerName ?? ''),
            sellerPhone: String(data.sellerPhone ?? ''),
            status: data.status ?? 'available',
            description: String(data.description ?? ''),
            recordedBy: String(data.recordedBy ?? ''),
            recordedByMemberId: String(data.recordedByMemberId ?? ''),
            latitude: Number(data.latitude ?? 0),
            longitude: Number(data.longitude ?? 0),
            mapAddress: String(data.mapAddress ?? ''),
            photoCount: Number(data.photoCount ?? 0),
            createdAtMs: tsToMs(data.createdAt),
            updatedAtMs: tsToMs(data.updatedAt),
            hasPendingWrites: d.metadata.hasPendingWrites,
          };
        });
        items.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
        setCloudProperties(items);
        markLoaded(snapshot.metadata.fromCache);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'properties');
        } catch (wrapped) {
          setFatalError(wrapped as Error);
        }
      }
    );

    const unsubFollowups = onSnapshot(
      followupsQuery,
      { includeMetadataChanges: true },
      (snapshot) => {
        const items: Followup[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? uid),
            customerId: String(data.customerId ?? ''),
            customerName: String(data.customerName ?? ''),
            propertyId: String(data.propertyId ?? ''),
            channel: data.channel ?? 'call',
            dueDate: String(data.dueDate ?? ''),
            status: data.status ?? 'pending',
            summary: String(data.summary ?? ''),
            outcomeNote: String(data.outcomeNote ?? ''),
            createdAtMs: tsToMs(data.createdAt),
            updatedAtMs: tsToMs(data.updatedAt),
            hasPendingWrites: d.metadata.hasPendingWrites,
          };
        });
        items.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
        setCloudFollowups(items);
        markLoaded(snapshot.metadata.fromCache);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'followups');
        } catch (wrapped) {
          setFatalError(wrapped as Error);
        }
      }
    );

    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        setProfileLoaded(true);
        if (snap.exists()) {
          setHasCloudProfile(true);
          const data = snap.data();
          if (typeof data.agencyName === 'string') {
            setBrandName(data.agencyName);
            try {
              localStorage.setItem(BRAND_STORAGE_KEY, data.agencyName);
            } catch {
              // ignore
            }
          }
        } else {
          setHasCloudProfile(false);
        }
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, `users/${uid}`);
        } catch (wrapped) {
          setFatalError(wrapped as Error);
        }
      }
    );

    return () => {
      unsubCustomers();
      unsubProperties();
      unsubFollowups();
      unsubProfile();
    };
  }, [authReady, uid, adminCheckReady, isAdmin, adminViewScope]);

  // One-time agent profile creation after sign-in so Admins can see registered team accounts
  useEffect(() => {
    if (!uid || !user?.emailVerified || !profileLoaded || hasCloudProfile || !isEffectivelyOnline) {
      return;
    }
    if (ensuredProfileUidsRef.current.has(uid)) return;
    ensuredProfileUidsRef.current.add(uid);

    const displayName = (user.displayName || user.email || 'Agent')
      .trim()
      .slice(0, FIELD_LIMITS.DISPLAY_NAME_MAX);
    const cleanAgency = brandName.trim().slice(0, FIELD_LIMITS.AGENCY_NAME_MAX);

    void setDoc(doc(db, 'users', uid), {
      ownerId: uid,
      displayName: displayName || 'Agent',
      agencyName: cleanAgency,
      phone: '',
      language: 'my',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }).catch(() => {
      // Allow retry later if offline
      ensuredProfileUidsRef.current.delete(uid);
    });
  }, [uid, user, profileLoaded, hasCloudProfile, isEffectivelyOnline, brandName]);

  // Admin-only listeners for /team_members, /admins, and /users directory
  useEffect(() => {
    if (!authReady || !uid || !isAdmin) {
      setCloudTeamMembers([]);
      setCloudAdmins([]);
      setCloudAgentProfiles([]);
      return;
    }

    const unsubTeam = onSnapshot(
      query(collection(db, 'team_members'), limit(100)),
      { includeMetadataChanges: true },
      (snapshot) => {
        const items: TeamMember[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? uid),
            name: String(data.name ?? ''),
            phone: String(data.phone ?? ''),
            email: String(data.email ?? ''),
            role: data.role === 'admin' ? 'admin' : 'agent',
            status: data.status === 'inactive' ? 'inactive' : 'active',
            linkedUid: String(data.linkedUid ?? ''),
            notes: String(data.notes ?? ''),
            createdAtMs: tsToMs(data.createdAt),
            updatedAtMs: tsToMs(data.updatedAt),
            hasPendingWrites: d.metadata.hasPendingWrites,
          };
        });
        items.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
        setCloudTeamMembers(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'team_members');
        } catch (wrapped) {
          setFatalError(wrapped as Error);
        }
      }
    );

    const unsubAdmins = onSnapshot(
      query(collection(db, 'admins'), limit(50)),
      (snapshot) => {
        const items: AdminRecord[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            userId: String(data.userId ?? d.id),
            email: String(data.email ?? ''),
            displayName: String(data.displayName ?? ''),
            addedBy: String(data.addedBy ?? ''),
            createdAtMs: tsToMs(data.createdAt),
          };
        });
        items.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setCloudAdmins(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'admins');
        } catch (wrapped) {
          setFatalError(wrapped as Error);
        }
      }
    );

    const unsubUsers = onSnapshot(
      query(collection(db, 'users'), limit(100)),
      (snapshot) => {
        const items: AgentProfileRecord[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            uid: d.id,
            displayName: String(data.displayName ?? d.id),
            agencyName: String(data.agencyName ?? ''),
            phone: String(data.phone ?? ''),
            language: data.language === 'en' ? 'en' : 'my',
            updatedAtMs: tsToMs(data.updatedAt),
          };
        });
        items.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
        setCloudAgentProfiles(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'users');
        } catch (wrapped) {
          setFatalError(wrapped as Error);
        }
      }
    );

    return () => {
      unsubTeam();
      unsubAdmins();
      unsubUsers();
    };
  }, [authReady, uid, isAdmin]);

  // Non-admin signed-in agents read active staff names from non-PII /team_directory
  useEffect(() => {
    if (!authReady || !uid || !adminCheckReady || isAdmin) {
      setCloudTeamDirectory([]);
      return;
    }

    const unsubDirectory = onSnapshot(
      query(collection(db, 'team_directory'), where('status', '==', 'active'), limit(100)),
      (snapshot) => {
        const items: TeamMember[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? ''),
            name: String(data.name ?? ''),
            phone: '',
            email: '',
            role: data.role === 'admin' ? 'admin' : 'agent',
            status: data.status === 'inactive' ? 'inactive' : 'active',
            linkedUid: '',
            notes: '',
            createdAtMs: tsToMs(data.updatedAt),
            updatedAtMs: tsToMs(data.updatedAt),
            hasPendingWrites: d.metadata.hasPendingWrites,
          };
        });
        items.sort((a, b) => a.name.localeCompare(b.name));
        setCloudTeamDirectory(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'team_directory');
        } catch (wrapped) {
          setFatalError(wrapped as Error);
        }
      }
    );

    return () => unsubDirectory();
  }, [authReady, uid, adminCheckReady, isAdmin]);

  const updateLocal = useCallback((updater: (prev: LocalStoreData) => LocalStoreData) => {
    setLocalStore((prev) => {
      const next = updater(prev);
      writeLocalStore(next);
      return next;
    });
  }, []);

  const isCloudMode = Boolean(uid);

  const customers = isCloudMode ? cloudCustomers : localStore.customers;
  const properties = isCloudMode ? cloudProperties : localStore.properties;
  const followups = isCloudMode ? cloudFollowups : localStore.followups;
  const teamMembers = isCloudMode
    ? isAdmin
      ? cloudTeamMembers
      : cloudTeamDirectory
    : localStore.teamMembers;

  const pendingCloudWrites = useMemo(() => {
    if (!isCloudMode) return 0;
    return (
      cloudCustomers.filter((c) => c.hasPendingWrites).length +
      cloudProperties.filter((p) => p.hasPendingWrites).length +
      cloudFollowups.filter((f) => f.hasPendingWrites).length
    );
  }, [isCloudMode, cloudCustomers, cloudProperties, cloudFollowups]);

  const localDraftCount =
    localStore.customers.length +
    localStore.properties.length +
    localStore.followups.length +
    (isAdmin ? localStore.teamMembers.length : 0);

  // Helper to run Firestore write seamlessly while offline (returns immediately after queueing in local cache)
  const executeFirestoreWrite = useCallback(
    async (op: OperationType, path: string, promiseFactory: () => Promise<void>) => {
      const promise = promiseFactory().catch((err) => {
        try {
          handleFirestoreError(err, op, path);
        } catch (wrapped) {
          setFatalError(wrapped as Error);
        }
      });
      if (isEffectivelyOnline) {
        await promise;
      }
    },
    [isEffectivelyOnline]
  );

  // --- Customer CRUD ---
  const createCustomer = useCallback(
    async (rawInput: CustomerInput): Promise<Customer> => {
      const clean = sanitizeCustomerInput(rawInput);
      const id = generateSafeDocId('cust');
      const now = Date.now();

      if (!uid) {
        const localRec: Customer = {
          id,
          ownerId: 'local_device',
          ...clean,
          createdAtMs: now,
          updatedAtMs: now,
          isLocalOnly: true,
        };
        updateLocal((prev) => ({
          ...prev,
          customers: [localRec, ...prev.customers],
        }));
        return localRec;
      }

      const path = `customers/${id}`;
      await executeFirestoreWrite(OperationType.CREATE, path, () =>
        setDoc(doc(db, 'customers', id), {
          ownerId: uid,
          ...clean,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );

      return {
        id,
        ownerId: uid,
        ...clean,
        createdAtMs: now,
        updatedAtMs: now,
        hasPendingWrites: !isEffectivelyOnline,
      };
    },
    [uid, updateLocal, executeFirestoreWrite, isEffectivelyOnline]
  );

  const updateCustomer = useCallback(
    async (id: string, rawInput: CustomerInput): Promise<void> => {
      const clean = sanitizeCustomerInput(rawInput);
      if (!uid) {
        updateLocal((prev) => ({
          ...prev,
          customers: prev.customers.map((c) =>
            c.id === id ? { ...c, ...clean, updatedAtMs: Date.now() } : c
          ),
        }));
        return;
      }
      const path = `customers/${id}`;
      await executeFirestoreWrite(OperationType.UPDATE, path, () =>
        updateDoc(doc(db, 'customers', id), {
          ...clean,
          updatedAt: serverTimestamp(),
        })
      );
    },
    [uid, updateLocal, executeFirestoreWrite]
  );

  const updateCustomerStage = useCallback(
    async (id: string, stage: LeadStage, nextFollowupDate?: string): Promise<void> => {
      if (!uid) {
        updateLocal((prev) => ({
          ...prev,
          customers: prev.customers.map((c) =>
            c.id === id
              ? {
                  ...c,
                  stage,
                  nextFollowupDate: nextFollowupDate ?? c.nextFollowupDate,
                  updatedAtMs: Date.now(),
                }
              : c
          ),
        }));
        return;
      }
      const path = `customers/${id}`;
      const patch: Record<string, unknown> = {
        stage,
        updatedAt: serverTimestamp(),
      };
      if (nextFollowupDate !== undefined) {
        patch.nextFollowupDate = nextFollowupDate.slice(0, 20);
      }
      await executeFirestoreWrite(OperationType.UPDATE, path, () =>
        updateDoc(doc(db, 'customers', id), patch)
      );
    },
    [uid, updateLocal, executeFirestoreWrite]
  );

  const deleteCustomer = useCallback(
    async (id: string): Promise<void> => {
      if (!uid) {
        updateLocal((prev) => ({
          ...prev,
          customers: prev.customers.filter((c) => c.id !== id),
          followups: prev.followups.filter((f) => f.customerId !== id),
        }));
        return;
      }
      const path = `customers/${id}`;
      await executeFirestoreWrite(OperationType.DELETE, path, () =>
        deleteDoc(doc(db, 'customers', id))
      );
    },
    [uid, updateLocal, executeFirestoreWrite]
  );

  // --- Property CRUD ---
  const createProperty = useCallback(
    async (rawInput: PropertyInput): Promise<Property> => {
      const clean = sanitizePropertyInput(rawInput);
      const id = generateSafeDocId('prop');
      const now = Date.now();

      if (!uid) {
        const localRec: Property = {
          id,
          ownerId: 'local_device',
          ...clean,
          createdAtMs: now,
          updatedAtMs: now,
          isLocalOnly: true,
        };
        updateLocal((prev) => ({
          ...prev,
          properties: [localRec, ...prev.properties],
        }));
        return localRec;
      }

      const path = `properties/${id}`;
      await executeFirestoreWrite(OperationType.CREATE, path, () =>
        setDoc(doc(db, 'properties', id), {
          ownerId: uid,
          ...clean,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );

      return {
        id,
        ownerId: uid,
        ...clean,
        createdAtMs: now,
        updatedAtMs: now,
        hasPendingWrites: !isEffectivelyOnline,
      };
    },
    [uid, updateLocal, executeFirestoreWrite, isEffectivelyOnline]
  );

  const updateProperty = useCallback(
    async (id: string, rawInput: PropertyInput): Promise<void> => {
      const clean = sanitizePropertyInput(rawInput);
      if (!uid) {
        updateLocal((prev) => ({
          ...prev,
          properties: prev.properties.map((p) =>
            p.id === id && p.status !== 'sold' ? { ...p, ...clean, updatedAtMs: Date.now() } : p
          ),
        }));
        return;
      }
      const path = `properties/${id}`;
      await executeFirestoreWrite(OperationType.UPDATE, path, () =>
        updateDoc(doc(db, 'properties', id), {
          ...clean,
          updatedAt: serverTimestamp(),
        })
      );
    },
    [uid, updateLocal, executeFirestoreWrite]
  );

  const updatePropertyStatus = useCallback(
    async (id: string, status: PropertyStatus): Promise<void> => {
      if (!uid) {
        updateLocal((prev) => ({
          ...prev,
          properties: prev.properties.map((p) =>
            p.id === id && p.status !== 'sold' ? { ...p, status, updatedAtMs: Date.now() } : p
          ),
        }));
        return;
      }
      const path = `properties/${id}`;
      await executeFirestoreWrite(OperationType.UPDATE, path, () =>
        updateDoc(doc(db, 'properties', id), {
          status,
          updatedAt: serverTimestamp(),
        })
      );
    },
    [uid, updateLocal, executeFirestoreWrite]
  );

  const updatePropertyLocation = useCallback(
    async (
      id: string,
      latitude: number,
      longitude: number,
      mapAddress: string
    ): Promise<void> => {
      const cleanLat = Math.min(90, Math.max(-90, Number(latitude) || 0));
      const cleanLng = Math.min(180, Math.max(-180, Number(longitude) || 0));
      const cleanAddr = mapAddress.trim().slice(0, FIELD_LIMITS.MAP_ADDRESS_MAX);

      if (!uid) {
        updateLocal((prev) => ({
          ...prev,
          properties: prev.properties.map((p) =>
            p.id === id && p.status !== 'sold'
              ? {
                  ...p,
                  latitude: cleanLat,
                  longitude: cleanLng,
                  mapAddress: cleanAddr,
                  updatedAtMs: Date.now(),
                }
              : p
          ),
        }));
        return;
      }

      const existing = cloudProperties.find((p) => p.id === id);
      const currentPhotoCount = existing ? Number(existing.photoCount ?? 0) : 0;
      const path = `properties/${id}`;
      await executeFirestoreWrite(OperationType.UPDATE, path, () =>
        updateDoc(doc(db, 'properties', id), {
          latitude: cleanLat,
          longitude: cleanLng,
          mapAddress: cleanAddr,
          photoCount: currentPhotoCount,
          updatedAt: serverTimestamp(),
        })
      );
    },
    [uid, cloudProperties, updateLocal, executeFirestoreWrite]
  );

  const savePhotosForProperty = useCallback(
    async (propertyId: string, photos: StoredPropertyPhoto[]): Promise<void> => {
      const clamped = photos.slice(0, FIELD_LIMITS.MAX_PHOTOS_PER_PROPERTY);
      await savePropertyPhotos(propertyId, clamped);
      setPropertyPhotosMap((prev) => {
        const next = { ...prev };
        if (clamped.length === 0) {
          delete next[propertyId];
        } else {
          next[propertyId] = clamped;
        }
        return next;
      });
    },
    []
  );

  const deleteProperty = useCallback(
    async (id: string): Promise<void> => {
      await deletePropertyPhotos(id);
      setPropertyPhotosMap((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      if (!uid) {
        updateLocal((prev) => ({
          ...prev,
          properties: prev.properties.filter((p) => p.id !== id),
        }));
        return;
      }
      const path = `properties/${id}`;
      await executeFirestoreWrite(OperationType.DELETE, path, () =>
        deleteDoc(doc(db, 'properties', id))
      );
    },
    [uid, updateLocal, executeFirestoreWrite]
  );

  // --- Follow-up CRUD ---
  const createFollowup = useCallback(
    async (rawInput: FollowupInput): Promise<Followup> => {
      const clean = sanitizeFollowupInput(rawInput);
      const id = generateSafeDocId('fup');
      const now = Date.now();

      if (!uid) {
        const localRec: Followup = {
          id,
          ownerId: 'local_device',
          ...clean,
          createdAtMs: now,
          updatedAtMs: now,
          isLocalOnly: true,
        };
        updateLocal((prev) => ({
          ...prev,
          followups: [localRec, ...prev.followups].sort((a, b) =>
            a.dueDate.localeCompare(b.dueDate)
          ),
          customers: prev.customers.map((c) =>
            c.id === clean.customerId
              ? { ...c, nextFollowupDate: clean.dueDate, updatedAtMs: now }
              : c
          ),
        }));
        return localRec;
      }

      const path = `followups/${id}`;
      await executeFirestoreWrite(OperationType.CREATE, path, async () => {
        const batch = writeBatch(db);
        batch.set(doc(db, 'followups', id), {
          ownerId: uid,
          ...clean,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'customers', clean.customerId), {
          nextFollowupDate: clean.dueDate,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      });

      return {
        id,
        ownerId: uid,
        ...clean,
        createdAtMs: now,
        updatedAtMs: now,
        hasPendingWrites: !isEffectivelyOnline,
      };
    },
    [uid, updateLocal, executeFirestoreWrite, isEffectivelyOnline]
  );

  const completeFollowup = useCallback(
    async (id: string, status: Extract<FollowupStatus, 'completed' | 'cancelled'>, outcomeNote: string): Promise<void> => {
      const cleanNote = outcomeNote.trim().slice(0, 800);
      if (!uid) {
        updateLocal((prev) => ({
          ...prev,
          followups: prev.followups.map((f) =>
            f.id === id && f.status === 'pending'
              ? { ...f, status, outcomeNote: cleanNote, updatedAtMs: Date.now() }
              : f
          ),
        }));
        return;
      }
      const path = `followups/${id}`;
      await executeFirestoreWrite(OperationType.UPDATE, path, () =>
        updateDoc(doc(db, 'followups', id), {
          status,
          outcomeNote: cleanNote,
          updatedAt: serverTimestamp(),
        })
      );
    },
    [uid, updateLocal, executeFirestoreWrite]
  );

  const rescheduleFollowup = useCallback(
    async (id: string, dueDate: string): Promise<void> => {
      const cleanDate = dueDate.trim().slice(0, 20);
      if (!uid) {
        updateLocal((prev) => ({
          ...prev,
          followups: prev.followups.map((f) =>
            f.id === id && f.status === 'pending'
              ? { ...f, dueDate: cleanDate, updatedAtMs: Date.now() }
              : f
          ),
        }));
        return;
      }
      const path = `followups/${id}`;
      await executeFirestoreWrite(OperationType.UPDATE, path, () =>
        updateDoc(doc(db, 'followups', id), {
          dueDate: cleanDate,
          updatedAt: serverTimestamp(),
        })
      );
    },
    [uid, updateLocal, executeFirestoreWrite]
  );

  const deleteFollowup = useCallback(
    async (id: string): Promise<void> => {
      if (!uid) {
        updateLocal((prev) => ({
          ...prev,
          followups: prev.followups.filter((f) => f.id !== id),
        }));
        return;
      }
      const path = `followups/${id}`;
      await executeFirestoreWrite(OperationType.DELETE, path, () =>
        deleteDoc(doc(db, 'followups', id))
      );
    },
    [uid, updateLocal, executeFirestoreWrite]
  );

  // Explicit user-triggered sample data loader (never called automatically on mount)
  const loadSampleData = useCallback(async () => {
    const sample = buildMyanmarSampleData();
    const teamMemberIdMap = new Map<string, { id: string; name: string }>();
    const customerIdMap = new Map<string, { id: string; name: string }>();
    const propertyIdMap = new Map<string, string>();

    if (!uid) {
      const now = Date.now();
      const newTeamMembers: TeamMember[] = sample.teamMembers.map((m) => {
        const id = generateSafeDocId('member');
        const clean = sanitizeTeamMemberInput(m.data);
        teamMemberIdMap.set(m.key, { id, name: clean.name });
        return {
          id,
          ownerId: 'local_device',
          ...clean,
          createdAtMs: now,
          updatedAtMs: now,
          isLocalOnly: true,
        };
      });
      const newProperties: Property[] = sample.properties.map((p) => {
        const id = generateSafeDocId('prop');
        propertyIdMap.set(p.key, id);
        const recMember = p.recordedByKey ? teamMemberIdMap.get(p.recordedByKey) : undefined;
        return {
          id,
          ownerId: 'local_device',
          ...sanitizePropertyInput({
            ...p.data,
            recordedBy: recMember?.name ?? p.data.recordedBy,
            recordedByMemberId: recMember?.id ?? '',
          }),
          createdAtMs: now,
          updatedAtMs: now,
          isLocalOnly: true,
        };
      });
      const newCustomers: Customer[] = sample.customers.map((c) => {
        const id = generateSafeDocId('cust');
        const clean = sanitizeCustomerInput(c.data);
        customerIdMap.set(c.key, { id, name: clean.name });
        return {
          id,
          ownerId: 'local_device',
          ...clean,
          createdAtMs: now,
          updatedAtMs: now,
          isLocalOnly: true,
        };
      });
      const newFollowups: Followup[] = sample.followups.map((f) => {
        const id = generateSafeDocId('fup');
        const cRef = customerIdMap.get(f.customerKey)!;
        const pId = propertyIdMap.get(f.propertyKey) ?? '';
        return {
          id,
          ownerId: 'local_device',
          ...sanitizeFollowupInput({
            ...f.data,
            customerId: cRef.id,
            customerName: cRef.name,
            propertyId: pId,
          }),
          createdAtMs: now,
          updatedAtMs: now,
          isLocalOnly: true,
        };
      });
      updateLocal((prev) => ({
        ...prev,
        teamMembers: [...newTeamMembers, ...prev.teamMembers],
        customers: [...newCustomers, ...prev.customers],
        properties: [...newProperties, ...prev.properties],
        followups: [...newFollowups, ...prev.followups].sort((a, b) =>
          a.dueDate.localeCompare(b.dueDate)
        ),
      }));
      return;
    }

    // Cloud batch write (uses existsAfter/getAfter in firestore.rules so atomic batch succeeds!)
    await executeFirestoreWrite(OperationType.WRITE, 'batch/sample', async () => {
      const batch = writeBatch(db);
      if (isAdmin) {
        for (const m of sample.teamMembers) {
          const id = generateSafeDocId('member');
          const clean = sanitizeTeamMemberInput(m.data);
          teamMemberIdMap.set(m.key, { id, name: clean.name });
          batch.set(doc(db, 'team_members', id), {
            ownerId: uid,
            ...clean,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, 'team_directory', id), {
            ownerId: uid,
            name: clean.name,
            role: clean.role,
            status: clean.status,
            updatedAt: serverTimestamp(),
          });
        }
      }
      for (const p of sample.properties) {
        const id = generateSafeDocId('prop');
        propertyIdMap.set(p.key, id);
        const recMember = p.recordedByKey ? teamMemberIdMap.get(p.recordedByKey) : undefined;
        batch.set(doc(db, 'properties', id), {
          ownerId: uid,
          ...sanitizePropertyInput({
            ...p.data,
            recordedBy: recMember?.name ?? p.data.recordedBy,
            recordedByMemberId: recMember?.id ?? '',
          }),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const c of sample.customers) {
        const id = generateSafeDocId('cust');
        const clean = sanitizeCustomerInput(c.data);
        customerIdMap.set(c.key, { id, name: clean.name });
        batch.set(doc(db, 'customers', id), {
          ownerId: uid,
          ...clean,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const f of sample.followups) {
        const id = generateSafeDocId('fup');
        const cRef = customerIdMap.get(f.customerKey)!;
        const pId = propertyIdMap.get(f.propertyKey) ?? '';
        batch.set(doc(db, 'followups', id), {
          ownerId: uid,
          ...sanitizeFollowupInput({
            ...f.data,
            customerId: cRef.id,
            customerName: cRef.name,
            propertyId: pId,
          }),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    });
  }, [uid, isAdmin, updateLocal, executeFirestoreWrite]);

  // Migrate local offline records collected prior to login into Cloud Firestore
  const syncLocalToCloud = useCallback(async () => {
    if (!uid || localDraftCount === 0) return;
    setIsSyncingLocal(true);
    try {
      const batch = writeBatch(db);
      const validCustomerIds = new Set<string>();
      const validPropertyIds = new Set<string>();

      if (isAdmin) {
        for (const m of localStore.teamMembers) {
          const clean = sanitizeTeamMemberInput(m);
          batch.set(doc(db, 'team_members', m.id), {
            ownerId: uid,
            ...clean,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, 'team_directory', m.id), {
            ownerId: uid,
            name: clean.name,
            role: clean.role,
            status: clean.status,
            updatedAt: serverTimestamp(),
          });
        }
      }
      for (const p of localStore.properties) {
        const id = p.id;
        validPropertyIds.add(id);
        const sanitizedProp = sanitizePropertyInput(p);
        batch.set(doc(db, 'properties', id), {
          ownerId: uid,
          ...sanitizedProp,
          propertyCode: sanitizedProp.propertyCode || id.toUpperCase().slice(0, FIELD_LIMITS.PROPERTY_CODE_MAX),
          ward: sanitizedProp.ward || '-',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const c of localStore.customers) {
        const id = c.id;
        validCustomerIds.add(id);
        batch.set(doc(db, 'customers', id), {
          ownerId: uid,
          ...sanitizeCustomerInput(c),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const f of localStore.followups) {
        if (!validCustomerIds.has(f.customerId)) continue;
        batch.set(doc(db, 'followups', f.id), {
          ownerId: uid,
          ...sanitizeFollowupInput({
            ...f,
            propertyId: validPropertyIds.has(f.propertyId) ? f.propertyId : '',
          }),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      updateLocal((prev) => ({
        customers: [],
        properties: [],
        followups: [],
        teamMembers: isAdmin ? [] : prev.teamMembers,
      }));
      setLastSyncedAt(Date.now());
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, 'batch/local-sync');
      } catch (wrapped) {
        setFatalError(wrapped as Error);
      }
    } finally {
      setIsSyncingLocal(false);
    }
  }, [uid, isAdmin, localDraftCount, localStore, updateLocal]);

  const toggleOfflineSimulation = useCallback(async () => {
    const nextSimulatedOffline = !simulatedOffline;
    setSimulatedOffline(nextSimulatedOffline);
    try {
      await setFirestoreNetworkEnabled(!nextSimulatedOffline);
    } catch {
      // Ignore network toggle errors
    }
  }, [simulatedOffline]);

  const handleSignIn = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setAuthError(null);
    await signOutUser();
  }, []);

  const saveBrandName = useCallback(
    async (nextName: string, language: 'my' | 'en' = 'my'): Promise<void> => {
      const clean = nextName.trim().slice(0, FIELD_LIMITS.AGENCY_NAME_MAX);
      setBrandName(clean);
      try {
        localStorage.setItem(BRAND_STORAGE_KEY, clean);
      } catch {
        // ignore
      }
      if (!uid) return;
      const path = `users/${uid}`;
      if (hasCloudProfile) {
        await executeFirestoreWrite(OperationType.UPDATE, path, () =>
          updateDoc(doc(db, 'users', uid), {
            agencyName: clean,
            updatedAt: serverTimestamp(),
          })
        );
      } else {
        const displayName = (user?.displayName || user?.email || 'Agent')
          .trim()
          .slice(0, FIELD_LIMITS.DISPLAY_NAME_MAX);
        await executeFirestoreWrite(OperationType.CREATE, path, () =>
          setDoc(doc(db, 'users', uid), {
            ownerId: uid,
            displayName: displayName || 'Agent',
            agencyName: clean,
            phone: '',
            language,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      }
    },
    [uid, user, hasCloudProfile, executeFirestoreWrite]
  );

  // --- Team Roster & Admin RBAC Management ---
  const createTeamMember = useCallback(
    async (rawInput: TeamMemberInput): Promise<TeamMember> => {
      const clean = sanitizeTeamMemberInput(rawInput);
      const id = generateSafeDocId('member');
      const now = Date.now();

      if (!uid) {
        const localRec: TeamMember = {
          id,
          ownerId: 'local_device',
          ...clean,
          createdAtMs: now,
          updatedAtMs: now,
          isLocalOnly: true,
        };
        updateLocal((prev) => ({
          ...prev,
          teamMembers: [localRec, ...prev.teamMembers],
        }));
        return localRec;
      }

      const path = `team_members/${id}`;
      await executeFirestoreWrite(OperationType.CREATE, path, async () => {
        const batch = writeBatch(db);
        batch.set(doc(db, 'team_members', id), {
          ownerId: uid,
          ...clean,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'team_directory', id), {
          ownerId: uid,
          name: clean.name,
          role: clean.role,
          status: clean.status,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      });

      return {
        id,
        ownerId: uid,
        ...clean,
        createdAtMs: now,
        updatedAtMs: now,
        hasPendingWrites: !isEffectivelyOnline,
      };
    },
    [uid, updateLocal, executeFirestoreWrite, isEffectivelyOnline]
  );

  const updateTeamMember = useCallback(
    async (id: string, rawInput: TeamMemberInput): Promise<void> => {
      const clean = sanitizeTeamMemberInput(rawInput);
      if (!uid) {
        updateLocal((prev) => ({
          ...prev,
          teamMembers: prev.teamMembers.map((m) =>
            m.id === id ? { ...m, ...clean, updatedAtMs: Date.now() } : m
          ),
        }));
        return;
      }
      const existingMember = cloudTeamMembers.find((m) => m.id === id);
      const ownerIdForDir = existingMember?.ownerId || uid;
      const path = `team_members/${id}`;
      await executeFirestoreWrite(OperationType.UPDATE, path, async () => {
        const batch = writeBatch(db);
        batch.update(doc(db, 'team_members', id), {
          ...clean,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'team_directory', id), {
          ownerId: ownerIdForDir,
          name: clean.name,
          role: clean.role,
          status: clean.status,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      });
    },
    [uid, cloudTeamMembers, updateLocal, executeFirestoreWrite]
  );

  const toggleTeamMemberStatus = useCallback(
    async (id: string, status: TeamMemberStatus, role: TeamRole): Promise<void> => {
      if (!uid) {
        updateLocal((prev) => ({
          ...prev,
          teamMembers: prev.teamMembers.map((m) =>
            m.id === id ? { ...m, status, role, updatedAtMs: Date.now() } : m
          ),
        }));
        return;
      }
      const existingMember = cloudTeamMembers.find((m) => m.id === id);
      const path = `team_members/${id}`;
      await executeFirestoreWrite(OperationType.UPDATE, path, async () => {
        const batch = writeBatch(db);
        batch.update(doc(db, 'team_members', id), {
          status,
          role,
          updatedAt: serverTimestamp(),
        });
        if (existingMember) {
          batch.set(doc(db, 'team_directory', id), {
            ownerId: existingMember.ownerId || uid,
            name: existingMember.name,
            role,
            status,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      });
    },
    [uid, cloudTeamMembers, updateLocal, executeFirestoreWrite]
  );

  const deleteTeamMember = useCallback(
    async (id: string): Promise<void> => {
      if (!uid) {
        updateLocal((prev) => ({
          ...prev,
          teamMembers: prev.teamMembers.filter((m) => m.id !== id),
        }));
        return;
      }
      const path = `team_members/${id}`;
      await executeFirestoreWrite(OperationType.DELETE, path, async () => {
        const batch = writeBatch(db);
        batch.delete(doc(db, 'team_members', id));
        batch.delete(doc(db, 'team_directory', id));
        await batch.commit();
      });
    },
    [uid, updateLocal, executeFirestoreWrite]
  );

  const grantAdminAccess = useCallback(
    async (targetUid: string, displayName: string, email: string): Promise<void> => {
      if (!uid || !isAdmin) return;
      const cleanUid = targetUid.trim();
      if (!isValidSafeId(cleanUid)) return;
      const cleanName = (displayName.trim() || 'Admin').slice(0, FIELD_LIMITS.DISPLAY_NAME_MAX);
      const cleanEmail = email.trim().slice(0, FIELD_LIMITS.EMAIL_MAX);

      const path = `admins/${cleanUid}`;
      await executeFirestoreWrite(OperationType.CREATE, path, () =>
        setDoc(doc(db, 'admins', cleanUid), {
          userId: cleanUid,
          email: cleanEmail,
          displayName: cleanName,
          addedBy: uid,
          createdAt: serverTimestamp(),
        })
      );
    },
    [uid, isAdmin, executeFirestoreWrite]
  );

  const revokeAdminAccess = useCallback(
    async (targetUid: string): Promise<void> => {
      if (!uid || !isAdmin) return;
      const cleanUid = targetUid.trim();
      if (!isValidSafeId(cleanUid)) return;
      const path = `admins/${cleanUid}`;
      await executeFirestoreWrite(OperationType.DELETE, path, () =>
        deleteDoc(doc(db, 'admins', cleanUid))
      );
    },
    [uid, isAdmin, executeFirestoreWrite]
  );

  return {
    user,
    authReady,
    authError,
    isCloudMode,
    isAdmin,
    isSuperAdmin,
    adminViewScope,
    setAdminViewScope,
    loadingCloud,
    browserOnline,
    simulatedOffline,
    isEffectivelyOnline,
    pendingCloudWrites,
    localDraftCount,
    isSyncingLocal,
    lastSyncedAt,
    brandName,
    propertyPhotosMap,
    customers,
    properties,
    followups,
    teamMembers,
    admins: cloudAdmins,
    agentProfiles: cloudAgentProfiles,
    saveBrandName,
    savePhotosForProperty,
    createCustomer,
    updateCustomer,
    updateCustomerStage,
    deleteCustomer,
    createProperty,
    updateProperty,
    updatePropertyStatus,
    updatePropertyLocation,
    deleteProperty,
    createFollowup,
    completeFollowup,
    rescheduleFollowup,
    deleteFollowup,
    createTeamMember,
    updateTeamMember,
    toggleTeamMemberStatus,
    deleteTeamMember,
    grantAdminAccess,
    revokeAdminAccess,
    loadSampleData,
    syncLocalToCloud,
    toggleOfflineSimulation,
    handleSignIn,
    handleSignOut,
  };
}
