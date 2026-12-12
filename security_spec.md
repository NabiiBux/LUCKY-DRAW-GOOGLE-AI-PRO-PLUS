# Security Specification: GNB Mentor Lucky Draw

## 1. Data Invariants
1. **PII Isolation**: Participant names and email addresses in `/entries/{entryId}` must never be readable or queryable by unauthenticated visitors or non-admin users.
2. **Terms Enforcement**: An entry cannot be created unless `agreedTerms`, `confirmedYouTubeSubscribe`, `confirmedVideoShare`, and `confirmedFacebookLikeShare` are all strictly `true`.
3. **Winner Integrity**: Public creators cannot self-assign `isWinner: true`; `isWinner` must be `false` on creation and can only be updated by an authenticated, email-verified Admin.
4. **Server Timestamps**: All `createdAt` and `updatedAt` timestamps must strictly equal `request.time`.
5. **Admin Verification**: Admin privileges require `request.auth != null`, `request.auth.token.email_verified == true`, and either the bootstrapped admin email (`thardesiproducts@gmail.com`) or existence in `/admins/{uid}`.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated `list` on `/entries` -> **DENIED** (PII leak blocked).
2. Unauthenticated `get` on `/entries/{id}` -> **DENIED** (PII leak blocked).
3. Entry creation with `agreedTerms: false` -> **DENIED**.
4. Entry creation with `confirmedYouTubeSubscribe: false` -> **DENIED**.
5. Entry creation with `isWinner: true` -> **DENIED** (privilege/outcome tampering).
6. Entry creation with extra shadow field `{ isAdmin: true }` -> **DENIED** (`hasOnly` rejection).
7. Entry creation with spoofed past `createdAt` timestamp -> **DENIED** (`request.time` mismatch).
8. Entry creation with oversized `firstName` (> 60 chars) or junk ID (> 128 chars) -> **DENIED**.
9. Non-admin `update` on `/entries/{id}` to flip `isWinner` -> **DENIED**.
10. Unauthenticated or unverified-email admin spoof on `/draws` -> **DENIED**.
11. Public `write` on `/settings/config` to hijack social URLs -> **DENIED**.
12. Non-admin `create` on `/admins/{uid}` to escalate privileges -> **DENIED**.
