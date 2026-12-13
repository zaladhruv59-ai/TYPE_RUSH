# Security Summary

A full-stack security audit and hardening pass was completed across the TYPE RUSH frontend, Express/WebSocket backend, Firestore security rules, and installed dependencies.

## Reviewed Files

- `firestore.rules` & `firestore.rules.test.ts` — Firestore schema validation, private user isolation, admin controls, and progression/economy write bounds
- `server.ts` — Express REST API, Firebase ID token verification, password authentication, session management, rate limiting, RSS news sanitization, admin authorization, and WebSocket multiplayer server
- `src/services/api.ts` — Client session token handling, API mutation routing, and profile synchronization
- `src/services/firestoreService.ts` — Firebase Auth session exchange, separated Firestore document reads/writes, and safe error handling
- `src/services/multiplayerClient.ts` & `src/App.tsx` — WebSocket player identity binding and session revocation on sign-out
- `src/components/NewsScreen.tsx` — Client-side external source URL validation
- `src/components/AdminScreen.tsx` — Authenticated admin catalog persistence
- `src/engine/progressionEngine.ts` — Server-side race validation, anti-cheat bounds, and competitive RP calculation
- `package.json` & `bun.lock` — Dependency vulnerability scan (`bun audit`, 450 packages checked, 0 vulnerabilities found)

## Issues Resolved

| Severity | Area | Finding | Fix Applied |
| :--- | :--- | :--- | :--- |
| High | Client Session Storage (`src/services/api.ts`) | Bearer session token was stored in `localStorage` (`typerush_token_v1`), exposing long-lived credentials to any client-side script access and leaving sessions active across reloads without re-verification. | Moved the Bearer session token to an in-memory variable (`authTokenMemory`), cleared any legacy `localStorage` token key, added `POST /api/auth/logout` revocation on sign-out, and exchanged fresh Firebase ID tokens on sign-in. |
| High | Unified Auth & Progression Bypass (`server.ts`, `src/services/api.ts`, `src/services/firestoreService.ts`) | Google/Firebase users bypassed the Express validation endpoints (`POST /api/races`, `/api/rewards/purchase`, `/api/rewards/equip`, `PUT /api/profile`) and lacked server-verified Firebase ID token exchange. | Implemented cryptographic RS256 Firebase ID token verification (`POST /api/auth/firebase`) against Google's official cached X.509 certificates (`securetoken@system.gserviceaccount.com`) validating `alg`, `kid`, `aud`, `iss`, `sub`, `exp`, `iat`, and `email_verified`, and routed Firebase users through server-authoritative API mutations before mirroring to Firestore. |
| High | Firestore Permissions & Document Isolation (`firestore.rules`, `src/services/firestoreService.ts`) | First-time migration rules allowed unbounded initial writes for `rankingPoints`, `rushCoins`, and `rushPoints`, and concurrent login reads previously surfaced a concatenated path error on `users/{uid}/private/info`. | Separated `users/{uid}` and `users/{uid}/private/info` reads/writes, ensured missing `private/info` documents are initialized for returning users, tightened first-time field-migration ceilings in `firestore.rules`, verified 0 lint errors and 42/42 tests, and deployed the rules. |
| Medium | Untrusted External Link Schemes (`server.ts`, `src/components/NewsScreen.tsx`) | Syndicated RSS article `<link>` values were rendered as clickable anchor `href` attributes without strict scheme validation. | Added `sanitizeSafeHttpUrl` on the server and `isSafeExternalUrl` on the client so only `https:` and `http:` URLs are accepted and rendered (with `rel="noopener noreferrer"`). |
| Medium | Password Verification & Endpoint Abuse (`server.ts`) | Email/password login compared PBKDF2 hex hashes using `!==` instead of constant-time comparison, and auth/mutation/admin endpoints lacked rate limiting. | Switched password hash verification to `crypto.timingSafeEqual` and added sliding-window rate limiters (`authRateLimit`, `mutationRateLimit`, `adminRateLimit`). |
| Medium | API Error Stack Trace Exposure & Crash Guard (`server.ts`, `src/engine/progressionEngine.ts`) | Unmatched `/api/*` paths fell through to SPA HTML, and an unhandled `TypeError` on missing `rankings` in online race payloads caused Express to return an HTML error page containing internal filesystem paths. | Guarded `raceResult.rankings` in `applyVerifiedSessionProgression`, added JSON 404 handling for unmatched `/api/*` routes, and added a sanitized JSON error handler for `/api/*` that logs internally without exposing stack traces. |
| Medium | Profile Field Tampering & Admin Catalog Auth (`server.ts`, `src/components/AdminScreen.tsx`) | `PUT /api/profile` needed strict allowlisting across nested cosmetic/car fields, and `AdminScreen` did not forward the verified Firebase Admin Bearer session when persisting track/car toggles. | Enforced a strict allowlist in `PUT /api/profile` (blocking client writes to coins, points, RP, league, wins, badges, and admin status), updated `verifyServerAdmin` to accept verified Firebase Admin sessions or timing-safe `ADMIN_PASSCODE`, and updated `AdminScreen` to send the Bearer token. |

## Safeguards Verified

| Control | Verification Result |
| :--- | :--- |
| Dependency Security (`bun audit`) | 450 packages audited; **0 vulnerabilities found**. |
| Firestore Rules Static Analysis (`npx eslint firestore.rules`) | **0 errors, 0 warnings**; deployed live via `DeployRules`. |
| Firestore & Engine Unit Tests (`tsx --test`) | **42/42 tests passed** (`firestore.rules.test.ts` + all engine suites, including fair-racing zero-pay-to-win proof). |
| Public Leaderboard Privacy | All 9 leaderboard endpoints verified PII-free (no `email`, `rushCoins`, or `friends` exposed). |
| Anti-Cheat & One-Time Online Tokens | Server rejects impossible WPM (`500 WPM` -> `400`), deduplicates repeated race IDs, and prevents replay of consumed WebSocket `onlineRaceToken`s. |
| Client Auth Token Storage | Zero auth tokens persisted to `localStorage`; server revokes session tokens immediately on `POST /api/auth/logout`. |

---

## PoC Verification

### 1. Forged Firebase ID Token Rejection (`POST /api/auth/firebase`)
- **Test**: Sent `POST /api/auth/firebase` with missing Authorization header and with a forged RS256 JWT (`kid: "fake"`, `sub: "attacker"`).
- **Result**: Server rejected both requests with HTTP `401 Unauthorized` before creating any session or account.

### 2. Profile Economy, Rank & Privilege Escalation Tampering (`PUT /api/profile`)
- **Test**: Authenticated regular user submitted `PUT /api/profile` attempting to overwrite `rushCoins: 999999`, `rushPoints: 999999`, `rankingPoints: 9999`, `wins: 500`, and `isAdmin: true`, alongside valid customization (`countryCode: "US"`, `carLoadout.numberPlateText: "AUDIT1"`).
- **Result**: Server returned HTTP `200`, applied only the allowlisted cosmetic fields (`countryCode`, `numberPlateText`), and preserved `rushCoins: 0`, `rankingPoints: 0`, `wins: 0`, and `isAdmin: false`.

### 3. Admin Endpoint Access Control (`PUT /api/admin/config`)
- **Test**: Authenticated non-admin user submitted `PUT /api/admin/config` with a valid Bearer token.
- **Result**: Server rejected the request with HTTP `403 Forbidden`.

### 4. Anti-Cheat, Duplicate Race Idempotency & One-Time Online Token Replay (`POST /api/races`)
- **Test A (Anti-Cheat)**: Submitted a `500 WPM` race payload -> rejected with HTTP `400`.
- **Test B (Idempotency)**: Re-submitted a valid race ID -> returned `{ duplicate: true }` with `wins` unchanged (`1`).
- **Test C (Online Token Replay)**: Completed a real 2-client WebSocket multiplayer match (`ws://localhost:3000/ws`), redeemed the server-issued `onlineRaceToken` on `POST /api/races` (+64 RP awarded), then attempted to reuse the same token on a second race ID -> RP did not increase (`64 === 64`).

### 5. Cosmetic Shop Ownership Enforcement (`POST /api/rewards/equip` & `/purchase`)
- **Test**: Attempted to equip unowned cosmetic `skin-alpine-track` -> rejected with HTTP `400`. Purchased with earned Rush Coins -> deducted balance (`675 -> 525`) and added to `inventory.ownedItemIds`. Subsequent equip succeeded (`200`).

### 6. Session Revocation & Timing-Safe Password Verification (`POST /api/auth/logout` & `/login`)
- **Test**: Called `POST /api/auth/logout` with active Bearer token -> subsequent `GET /api/profile/me` with that token returned HTTP `401`. Submitted wrong password to `POST /api/auth/login` -> returned HTTP `401`. Submitted valid password -> returned HTTP `200` with full persisted profile state.

### 7. Untrusted News URL Filtering & API Error Sanitization
- **Test**: Verified `GET /api/news?category=World+News` returned deduplicated items with `http:`/`https:` URLs only; verified `GET /api/does-not-exist` returned sanitized JSON `404` (`{ "error": "API endpoint not found." }`) with no HTML or stack trace leakage.
