# BloodBridge Architecture

## Overview

```
React SPA (Vite, :5173) ──REST /api──▶ Express API (:4000) ──Prisma──▶ SQLite (dev) / PostgreSQL (prod)
        ▲                                  │
        └──────── Socket.IO ◀──────────────┘  (persisted Notification rows + live emit)
```

- Frontend: React 18 + TypeScript, Tailwind (dark/light, glassmorphism,
  palette #080F1F / #E63946 / #FF365D / #20D9E8), Framer Motion, Recharts,
  Leaflet/OpenStreetMap, react-router with role guards.
- Backend: Express + TypeScript, modular routes (`src/routes/*`), services
  (`matching`, `notify`, `audit`, `analytics`, `notifications-transport`),
  zod validation middleware, centralized error envelope
  `{success, data}` / `{success:false, error, code}`.
- Auth: bcrypt password hashing, JWT access token (1h) + rotating refresh
  tokens (7d, SHA-256 hashes stored, revoked on logout/rotation). RBAC
  enforced on every protected route server-side; frontend guards are UX only.
  ADMIN cannot self-register.
- Security: helmet, CORS allowlist, rate limiting, input validation,
  donor phone/email never exposed in matches/responses, audit log for admin
  actions, verification, inventory issue and request fulfilment.

## Matching engine (`backend/src/services/matching.ts`)

On request creation (and for donor nearby-requests):

1. RBC ABO/Rh compatibility matrix (O− universal donor, AB+ universal
   recipient; component compatibility kept separate from plasma rules).
2. Eligibility: age 18–65 and weight ≥50 kg when known, ≥90 days since
   last donation, `available=true`, active account.
3. Haversine distance from request location; score combines exact group
   match, verification, distance and urgency; ranked matches persisted.
4. Notifications created for matched donors + Socket.IO emit to
   `user:<id>` rooms; notifications are stored, not just displayed.

Potential matches only — clinical suitability is decided by professionals.

## Inventory integrity

Issue runs in a single Prisma transaction: FIFO by expiry, non-expired lots
only, conditional decrement (`units >= take`) so concurrent issues cannot
double-allocate or drive stock negative; over-issue/expired → HTTP 409.
Dispatch record created; linked request fulfilment updated in same flow.

## Real-time

Socket.IO with JWT in `auth.token`; server emits `notification` and
`request:match`. Every emit corresponds to a persisted Notification row
retrievable via `GET /api/notifications`.

## Integrations status

| Integration | Status |
|---|---|
| Leaflet/OpenStreetMap maps | Working, no key needed |
| Email/SMS/OTP | Interface + console dev transport; **blocked by config** (no provider) |
| Google Maps | Optional future config, not used |
| Cloud storage / document upload | Not implemented |
