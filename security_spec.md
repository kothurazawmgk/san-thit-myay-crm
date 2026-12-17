# Security Specification — SanThitMyay Real Estate CRM

## 1. Data Invariants
1. **Strict Agent PII Isolation**: All customer phone numbers, seller phone numbers, agent profiles, and follow-up records are strictly isolated per authenticated agent (`ownerId == request.auth.uid`) with verified email (`request.auth.token.email_verified == true`).
2. **Relational Follow-up Integrity**: A `followup` document cannot be created unless its referenced `customerId` exists in `/customers/{customerId}` and belongs to `request.auth.uid`.
3. **Immutable Ownership & Creation Timestamps**: `ownerId`, `customerId` (on follow-ups), and `createdAt` can never be mutated after creation. Server time (`request.time`) is strictly enforced on `createdAt` (create) and `updatedAt` (create/update).
4. **Terminal State Locking**: Once a `followup` reaches `status == 'completed'` or `status == 'cancelled'`, or a `property` reaches `status == 'sold'`, no further updates are permitted.
5. **Strict Key & Size Enforcement**: Every create enforces exact `hasAll` and `hasOnly` keys; every update enforces action-scoped `affectedKeys().hasOnly(...)` wrapped inside `isValid[Entity](incoming())`. Every string enforces explicit `.size()` bounds and IDs match `^[a-zA-Z0-9_\-]+$`.
6. **Team-Scoped Master Gate & PIN Verification**: All `/teams/{teamCode}/listings`, `/clients`, and `/followups` require verified sign-in, matching `teams/{teamCode}/members/{uid}`, matching `pinVerifier == teams/{teamCode}.pinHash` when `hasPin == true`, and `resource.data.teamCode == teamCode`. Listing `/teams` is strictly denied (`allow list: if false;`) to prevent workspace enumeration.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Shadow Field Injection on Customer Create**: Adding ghost key `isAdmin: true` to `/customers/{id}`.
2. **Identity Spoofing on Customer Create**: Setting `ownerId` to another agent's UID.
3. **Unverified Email Write**: Attempting write when `request.auth.token.email_verified == false`.
4. **PII Cross-Tenant Read**: Reading `/customers/{otherAgentsCustomer}` as a different authenticated user.
5. **Blanket List Query Scraping**: Listing `/customers` without scoping to `ownerId == request.auth.uid`.
6. **ID Poisoning**: Creating `/properties/<150-char-invalid-chars-id>` with characters outside `^[a-zA-Z0-9_\-]+$`.
7. **Orphan Follow-up Creation**: Creating `/followups/{id}` with a non-existent `customerId` or another agent's `customerId`.
8. **Terminal State Mutation (Follow-up)**: Updating a follow-up whose existing `status` is `'completed'`.
9. **Terminal State Mutation (Property)**: Updating a property whose existing `status` is `'sold'`.
10. **Immutable Field Tampering**: Attempting to modify `createdAt` or `ownerId` during a customer update.
11. **Value Poisoning on Update**: Updating `notes` on a customer with a 5,000-character string exceeding `maxLength: 1200`.
12. **Timestamp Forgery**: Providing a backdated client timestamp instead of `request.time` for `createdAt` / `updatedAt`.
13. **Team Workspace Enumeration & Cross-Team Access**: Listing `/teams` or reading `/teams/OTHER-TEAM/listings/{id}` without verified membership + matching `pinVerifier`.
