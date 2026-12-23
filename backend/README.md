# BloodBridge Backend

Node.js + Express + TypeScript + Prisma (SQLite locally) API for BloodBridge.
No external services or API keys are required to run it locally.

> **Disclaimer:** BloodBridge surfaces *potential* donor matches only, using the
> standard RBC ABO/Rh compatibility matrix and simple eligibility heuristics
> (age 18–65 and weight ≥ 50 kg when known, ≥ 90 days since last donation,
> availability). Compatibility, eligibility and transfusion decisions must
> always be confirmed by qualified clinical professionals and laboratory
> cross-matching. Component-specific rules (plasma/platelets) differ from RBC.

## Quick start (Windows PowerShell)

```powershell
cd backend
Copy-Item .env.example .env
npm install
npm run db:push
npm run db:seed
npm run dev
```

API base: `http://localhost:4000` — health check: `GET /api/health`.

Scripts: `dev` (tsx watch), `build`, `start`, `test` (vitest + supertest,
separate `prisma/test.db`), `db:push`, `db:seed`, `db:reset`
(force-reset + seed; wipes the local dev database).

## Demo accounts (seeded, fictional)

Password for all: `Demo@1234`

| Email | Role |
| --- | --- |
| donor@bloodbridge.demo | DONOR (O+, verified, Ahmedabad) |
| patient@bloodbridge.demo | PATIENT |
| hospital@bloodbridge.demo | HOSPITAL (verified) |
| bloodbank@bloodbridge.demo | BLOOD_BANK (verified) |
| admin@bloodbridge.demo | ADMIN |

Plus ~12 extra donors, 3 hospitals and 3 blood banks in total, inventory
across groups/components (some expiring soon / low stock for alerts),
requests in varied statuses, donations and notifications.

## API contract

All responses are JSON: `{ success: true, data: ... }` on success (object
fields are also mirrored at the top level, e.g. health returns
`{ success:true, data:{status:"ok"}, status:"ok" }`) and
`{ success: false, error: "message", code: "..." }` on failure.
Authenticated routes need `Authorization: Bearer <accessToken>`.

Roles: `DONOR`, `PATIENT`, `HOSPITAL`, `BLOOD_BANK`, `ADMIN` (admin cannot
self-register). Blood groups: `A+ A- B+ B- AB+ AB- O+ O-`. Components:
`WHOLE_BLOOD`, `RBC`, `PLASMA`, `PLATELETS`. Urgency: `LOW|MEDIUM|HIGH|CRITICAL`.
Request status: `OPEN|MATCHED|FULFILLED|CANCELLED|EXPIRED`.

Endpoints: `GET /api/health`, `GET /api/public/stats|availability|organizations`,
`POST /api/auth/register|login|refresh|logout|forgot-password|reset-password`,
`GET /api/auth/me`, `PATCH /api/profile`, `GET|POST /api/requests`,
`GET /api/requests/:id`, `PATCH /api/requests/:id/cancel`,
`POST /api/requests/:id/respond`, `PATCH /api/requests/:id/responses/:responseId`,
`GET /api/donor/nearby-requests`, `GET|POST /api/appointments`,
`GET /api/appointments/incoming`, `PATCH /api/appointments/:id[/cancel]`,
`GET|POST /api/inventory`, `PATCH /api/inventory/:id`,
`POST /api/inventory/issue`, `GET /api/inventory/dispatches|alerts`,
`GET /api/notifications`, `PATCH /api/notifications/:id/read|read-all`,
`GET /api/donations`, `GET /api/admin/stats|users|requests|audit-logs|analytics`,
`PATCH /api/admin/users/:id`, `GET /api/analytics/overview`.

Notes:

- Access tokens last 1h; refresh tokens (7d) are rotated on every refresh and
  only their SHA-256 hash is stored. Passwords are bcrypt-hashed.
- `forgot-password` returns `devResetToken` **only when
  `NODE_ENV != production`**, because email delivery is not configured
  (see below). Never expose it in production.
- Donor phone/email are never exposed in request matches/responses.
- Inventory issue is transactional: FIFO by expiry, non-expired lots only,
  conditional decrements so concurrent issues cannot go negative or
  double-allocate. Over-issue returns `409 INSUFFICIENT_STOCK`.
- Analytics shapes: `requestsByStatus: [{status,count}]`,
  `requestsByGroup: [{bloodGroup,count}]`,
  `donationsByMonth: [{month:"YYYY-MM",count,units}]`,
  `inventoryByGroup: [{bloodGroup,units}]`.
- Socket.IO: connect with `auth: { token: <accessToken> }`; the server joins
  you to room `user:<id>` and emits `notification` and `request:match` events.
- Audit log entries are written for admin actions, user verification,
  inventory issue and request fulfilment.

## Email / SMS — blocked-by-config

`src/services/notifications-transport.ts` defines a `NotificationTransport`
interface; the only shipped implementation is a console dev transport that
logs messages. No provider keys exist or are needed locally. To enable real
delivery, implement the interface with a provider (SMTP/SES, Twilio/MSG91),
read credentials from environment variables, and swap the exported transport.

## Database

SQLite file `prisma/dev.db` via `DATABASE_URL="file:./dev.db"`. The schema is
portable to Postgres: change the datasource provider to `postgresql`, set a
Postgres `DATABASE_URL`, and optionally convert the String enum-like fields
(role, bloodGroup, …) to native Prisma enums — see comments in
`prisma/schema.prisma`.
