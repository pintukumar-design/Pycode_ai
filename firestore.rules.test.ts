/**
 * Security Rules Assertion Matrix for PYCODE AI (Dirty Dozen TDD Spec).
 * Run with @firebase/rules-unit-testing against a local Firestore emulator.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email: string; email_verified: boolean } | null;
  expected: 'PERMISSION_DENIED' | 'ALLOWED';
  rationale: string;
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Self-admin escalation on profile create',
    operation: 'create',
    path: '/users/userA',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
    rationale: 'incoming().role == "user" blocks setting role="admin".',
  },
  {
    id: 2,
    name: 'Plan & dailyLimit spoofing on update',
    operation: 'update',
    path: '/users/userA',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
    rationale: 'Owner affectedKeys() excludes role, plan, dailyLimit, and disabled.',
  },
  {
    id: 3,
    name: 'Shadow ghost field on conversation create',
    operation: 'create',
    path: '/users/userA/conversations/conv1',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidConversation enforces strict hasAll + hasOnly keys.',
  },
  {
    id: 4,
    name: 'Cross-user conversation read',
    operation: 'get',
    path: '/users/userA/conversations/conv1',
    auth: { uid: 'userB', email: 'b@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
    rationale: 'Requires isOwner(userId) || isAdmin().',
  },
  {
    id: 5,
    name: 'Cross-user PII email read',
    operation: 'get',
    path: '/users/userA/private/account',
    auth: { uid: 'userB', email: 'b@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
    rationale: 'Split collection restricts PII strictly to owner or admin.',
  },
  {
    id: 6,
    name: 'Unverified admin email spoof attack',
    operation: 'create',
    path: '/announcements/ann1',
    auth: { uid: 'spoof', email: 'pintu.insight7@gmail.com', email_verified: false },
    expected: 'PERMISSION_DENIED',
    rationale: 'isAdmin() mandates isVerifiedUser() (email_verified == true).',
  },
  {
    id: 7,
    name: 'Spoofed message ownerId',
    operation: 'create',
    path: '/users/userA/conversations/conv1/messages/msg1',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidMessage checks data.ownerId == userId == request.auth.uid.',
  },
  {
    id: 8,
    name: 'Orphaned message under missing conversation',
    operation: 'create',
    path: '/users/userA/conversations/missingConv/messages/msg1',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
    rationale: 'ownsParentConversation() checks exists() and ownerId match.',
  },
  {
    id: 9,
    name: 'Client-forged createdAt timestamp',
    operation: 'create',
    path: '/users/userA/conversations/conv2',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
    rationale: 'Requires incoming().createdAt == request.time.',
  },
  {
    id: 10,
    name: 'ID poisoning with invalid characters',
    operation: 'create',
    path: '/users/userA/conversations/bad$id!spaces',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidId enforces ^[a-zA-Z0-9_\\-]+$ and <= 128 chars.',
  },
  {
    id: 11,
    name: 'Oversized message content payload',
    operation: 'create',
    path: '/users/userA/conversations/conv1/messages/msgBig',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidMessage enforces data.content.size() <= 30000.',
  },
  {
    id: 12,
    name: 'Usage log tampering by owner',
    operation: 'delete',
    path: '/usageLogs/log1',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
    rationale: 'Usage logs are immutable for non-admin accounts.',
  },
];
