# Security Specification & Payload-First Verification

## 1. Data Invariants
1. `submissions/{submissionId}` contains candidate PII (`fullName`, `phone`, `email`) and may ONLY be read (`get`, `list`), updated, or deleted by verified Admin HR (`isAdmin()`).
2. Candidates submit without Google login; therefore `submissions/{submissionId}` allows `create` only with strict schema validation (`hasAll` + `hasOnly`), `sheetSynced == false`, `finalCombinedScore == null`, `interview.conducted == false`, bounded string/map/list sizes, and server timestamp `createdAt == request.time`.
3. `candidate_locks/{lockId}` stores NO PII—only `{ status: 'SUBMITTED', createdAt: request.time }` keyed by SHA-256 hex digest—so `allow get` on an exact lock ID checks duplicate exam attempts without enabling `list` scraping.
4. `workspace_config/{configId}` and `admins/{uid}` never allow public/candidate writes or privilege escalation.
5. `test/connection` allows single-doc `get` only so the startup `testConnection()` probe succeeds without exposing data.

## 2. Dirty Dozen Adversarial Payloads
1. **Unauthenticated List PII (`submissions`)**: Unauthenticated `list /submissions` -> `PERMISSION_DENIED`.
2. **Non-Admin Get PII (`submissions/{id}`)**: Authenticated non-admin user `get /submissions/{id}` -> `PERMISSION_DENIED`.
3. **Shadow Field Injection on Create (`submissions`)**: Create payload with extra field `isAdminBypass: true` -> `PERMISSION_DENIED` (`hasOnly` rejection).
4. **Pre-Forged Interview Outcome on Create (`submissions`)**: Create payload with `interview.conducted: true` or `finalCombinedScore: 100` -> `PERMISSION_DENIED`.
5. **Pre-Synced Flag Injection on Create (`submissions`)**: Create payload with `sheetSynced: true` -> `PERMISSION_DENIED`.
6. **ID Poisoning (`submissions`)**: Path `{submissionId}` exceeding 128 chars or containing invalid symbols (`../bad`) -> `PERMISSION_DENIED`.
7. **Mismatched Document ID (`submissions`)**: `data.id != submissionId` -> `PERMISSION_DENIED`.
8. **Client-Forged Timestamp (`submissions`)**: `createdAt != request.time` -> `PERMISSION_DENIED`.
9. **Denial-of-Wallet Oversized String (`submissions`)**: `fullName` > 100 chars or `adminNotes` > 2000 chars -> `PERMISSION_DENIED`.
10. **Immutable PII Mutation on Update (`submissions`)**: Admin/attacker modifying `email`, `phone`, `fullName`, or `createdAt` -> `PERMISSION_DENIED`.
11. **Lock Enumeration (`candidate_locks`)**: `list /candidate_locks` -> `PERMISSION_DENIED`.
12. **Self-Assigned Admin Escalation (`admins/{uid}`)**: Signed-in user creating `/admins/{uid}` with `role: 'admin'` -> `PERMISSION_DENIED`.
