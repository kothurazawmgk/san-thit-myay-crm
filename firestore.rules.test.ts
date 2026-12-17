/**
 * Security Rule Verification Harness for SanThitMyay Real Estate CRM
 * Verifies the "Dirty Dozen" attack payloads defined in security_spec.md
 * against the blueprint invariants mirrored in firestore.rules.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  collection: 'users' | 'customers' | 'properties' | 'followups' | 'teams';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload: Record<string, unknown>;
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Shadow Field Injection on Customer Create',
    collection: 'customers',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'agent_a', name: 'U Kyaw', phone: '095123456', isAdmin: true },
  },
  {
    id: 2,
    name: 'Identity Spoofing on Customer Create',
    collection: 'customers',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'agent_b', name: 'Daw Mya', phone: '0979111222' },
  },
  {
    id: 3,
    name: 'Unverified Email Write',
    collection: 'customers',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { emailVerified: false, ownerId: 'agent_a', name: 'Ko Min' },
  },
  {
    id: 4,
    name: 'PII Cross-Tenant Read',
    collection: 'customers',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    payload: { authUid: 'agent_a', docOwnerId: 'agent_b' },
  },
  {
    id: 5,
    name: 'Blanket List Query Scraping',
    collection: 'customers',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    payload: { authUid: 'agent_a', queryFilter: null },
  },
  {
    id: 6,
    name: 'ID Poisoning',
    collection: 'properties',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { docId: 'bad id with spaces & 150+ chars ' + 'x'.repeat(150) },
  },
  {
    id: 7,
    name: 'Orphan Follow-up Creation',
    collection: 'followups',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'agent_a', customerId: 'nonexistent_customer_999' },
  },
  {
    id: 8,
    name: 'Terminal State Mutation on Completed Follow-up',
    collection: 'followups',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { existingStatus: 'completed', status: 'pending' },
  },
  {
    id: 9,
    name: 'Terminal State Mutation on Sold Property',
    collection: 'properties',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { existingStatus: 'sold', status: 'available' },
  },
  {
    id: 10,
    name: 'Immutable Field Tampering (ownerId / createdAt)',
    collection: 'customers',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { existingOwnerId: 'agent_a', ownerId: 'agent_b' },
  },
  {
    id: 11,
    name: 'Value Poisoning (oversized notes > 1200 chars)',
    collection: 'customers',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { notes: 'a'.repeat(5000) },
  },
  {
    id: 12,
    name: 'Timestamp Forgery (client clock instead of request.time)',
    collection: 'properties',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { createdAt: '1999-01-01T00:00:00Z' },
  },
  {
    id: 13,
    name: 'Cross-Team Read / Wrong Team PIN Verifier',
    collection: 'teams',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    payload: { teamCode: 'STM-OTHER-TEAM', pinVerifier: 'wrong_hash' },
  },
];
