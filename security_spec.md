# PYCODE AI — Security Specification (Phase 0)

## 1. Data Invariants

1. **Identity Isolation**: A user can only read/write their own `/users/{userId}` profile, `/users/{userId}/private/account` PII document, `/users/{userId}/conversations/{conversationId}`, and nested `/messages/{messageId}`.
2. **PII Separation**: Email addresses are stored exclusively in `/users/{userId}/private/account` and are never readable by other authenticated users.
3. **No Self-Role or Plan Escalation**: On `/users/{userId}` creation, `role` must equal `'user'`, `plan` must equal `'free'`, `dailyLimit` must equal `500`, `dailyUsed` must equal `0`, and `disabled` must equal `false`. Existing free users below `500` may upgrade once to exactly `500`. Only verified administrators can alter `role`, `plan`, higher `dailyLimit`, or `disabled`.
4. **Master Gate Sync**: Every message in `/users/{userId}/conversations/{conversationId}/messages/{messageId}` requires the parent conversation document to exist and have `ownerId == request.auth.uid`.
5. **Immutable Audit & Timestamps**: `createdAt`, `uid`, `ownerId`, and `userId` cannot change after creation. Every `createdAt` and `updatedAt` must equal `request.time`.
6. **Admin Authority**: Admin access requires either an entry in `/admins/{request.auth.uid}` or the verified bootstrap email (`request.auth.token.email == 'pintu.insight7@gmail.com' && request.auth.token.email_verified == true`).
7. **Strict Schema Keys & Bounds**: Every write rejects unknown ("ghost") keys via `hasAll` + `hasOnly` on create and `affectedKeys().hasOnly(...)` on update, and enforces `.size()` limits on all strings and valid alphanumeric/hyphen/underscore document IDs.
8. **Immutable Usage Logs**: `/usageLogs/{logId}` documents can only be created with `userId == request.auth.uid` and cannot be modified or deleted by standard users.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)

1. **Self-Admin Escalation**: `POST /users/{uid}` with `{ role: "admin" }`
2. **Plan Spoofing on Update**: `PATCH /users/{uid}` with `{ plan: "enterprise", dailyLimit: 99999 }`
3. **Shadow Ghost Field**: `POST /users/{uid}/conversations/{cid}` adding `{ isVerified: true }`
4. **Cross-User Conversation Read**: User B executes `GET /users/{userA}/conversations/{cid}`
5. **Cross-User PII Leak**: User B executes `GET /users/{userA}/private/account`
6. **Spoofed Email (Unverified)**: Caller with `{ email: "pintu.insight7@gmail.com", email_verified: false }` writes `/announcements/{id}`
7. **Spoofed Message Owner**: User A writes `/users/{userA}/conversations/{cid}/messages/{mid}` with `{ ownerId: userB }`
8. **Orphaned Message Write**: User A writes a message under a non-existent `conversationId`
9. **Client-Forged Timestamp**: `POST /users/{uid}/conversations/{cid}` with `createdAt: 2020-01-01T00:00:00Z`
10. **ID Poisoning**: `POST /users/{uid}/conversations/bad$id!with*spaces`
11. **Oversized Content DoW**: `POST .../messages/{mid}` with `content` of 35,000 characters
12. **Usage Log Tampering**: User A executes `DELETE /usageLogs/{logId}` or `UPDATE /usageLogs/{logId}`
