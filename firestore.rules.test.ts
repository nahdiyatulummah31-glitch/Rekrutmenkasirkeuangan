/**
 * Security Rule Verification Matrix (Payload-First TDD Reference)
 * Maps each Dirty Dozen vector to expected PERMISSION_DENIED enforcement in firestore.rules.
 */
export interface DirtyDozenCase {
  id: number;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  description: string;
  expectedOutcome: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    collection: 'submissions',
    operation: 'list',
    description: 'Unauthenticated list on submissions must be denied',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    collection: 'submissions',
    operation: 'get',
    description: 'Non-admin authenticated read on submission PII must be denied',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    collection: 'submissions',
    operation: 'create',
    description: 'Shadow key injection (extra unexpected key) must be rejected by hasOnly',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    collection: 'submissions',
    operation: 'create',
    description: 'Create with interview.conducted == true or non-null finalCombinedScore must be denied',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    collection: 'submissions',
    operation: 'create',
    description: 'Create with sheetSynced == true must be denied',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    collection: 'submissions',
    operation: 'create',
    description: 'Invalid or >128 char submissionId path variable must be denied',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    collection: 'submissions',
    operation: 'create',
    description: 'Payload id mismatching document path submissionId must be denied',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    collection: 'submissions',
    operation: 'create',
    description: 'Client-provided createdAt != request.time must be denied',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    collection: 'submissions',
    operation: 'create',
    description: 'Oversized string payload (e.g. fullName > 100 chars) must be denied',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    collection: 'submissions',
    operation: 'update',
    description: 'Mutating immutable candidate identity fields (email/phone/fullName/createdAt) must be denied',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    collection: 'candidate_locks',
    operation: 'list',
    description: 'Listing candidate_locks collection must be denied to prevent enumeration',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    collection: 'admins',
    operation: 'create',
    description: 'Self-assigning admin document in /admins/{uid} must be denied',
    expectedOutcome: 'PERMISSION_DENIED',
  },
];
