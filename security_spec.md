# TYPE RUSH Security Specification (Firestore Rules)

## Data Invariants
1. **Identity Integrity**: Every user profile (`/users/{userId}`), private document (`/users/{userId}/private/{docId}`), and leaderboard standing (`/leaderboard/{userId}`) must match `request.auth.uid` on create and keep `uid` immutable on update.
2. **PII Isolation**: Email addresses and private friend lists live exclusively under `/users/{userId}/private/{docId}` and can only be read/written by the owning verified user or an admin.
3. **Anti-Cheat Numeric Bounds**: WPM values are bounded to `0..220`, accuracy to `0..100`, positions to `1..8`, and string lengths match `firebase-blueprint.json` verbatim.
4. **Immutable Race Logs**: Completed race records in `/races/{raceId}` are append-only (`create` by owner, `read` by owner or admin, no client-side `update` to alter historical scores).
5. **Admin-Only Content & Moderation**: `/announcements`, `/customChallenges`, and `/reports` moderation require verified admin identity (`admins/{uid}` document or verified bootstrapped admin email).
6. **Temporal Integrity**: `createdAt` and `updatedAt` fields require server `request.time`.

## Adversarial Test Payloads ("Dirty Dozen")
1. **Shadow Field Injection**: Creating `/users/u1` with extra field `isAdmin: true` -> DENIED.
2. **Identity Spoofing on Profile**: User `u1` creating `/users/u2` with `uid: "u1"` -> DENIED.
3. **Unverified Email Write**: Creating `/users/u1` with `email_verified: false` -> DENIED.
4. **PII Blanket Read**: User `u2` reading `/users/u1/private/info` -> DENIED.
5. **Oversized ID Poisoning**: Creating `/races/{150-char-id}` -> DENIED by `isValidId`.
6. **Impossible WPM Tampering**: Writing `/leaderboard/u1` with `highestWpm: 999` -> DENIED.
7. **Immutable Field Mutation**: Updating `/users/u1` to change `createdAt` or `uid` -> DENIED.
8. **Historical Race Tampering**: Updating `/races/r1` after completion -> DENIED.
9. **Unauthorized Announcement Creation**: Non-admin creating `/announcements/a1` -> DENIED.
10. **Admin Email Spoofing**: Request with admin email but `email_verified: false` -> DENIED.
11. **Report Status Tampering**: Non-admin creating `/reports/rep1` with `status: "resolved"` -> DENIED.
12. **Client Timestamp Forgery**: Creating `/races/r1` with client-forged `createdAt` != `request.time` -> DENIED.
