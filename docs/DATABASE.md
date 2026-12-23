# BloodBridge Database

Prisma schema: `backend/prisma/schema.prisma`. Local dev uses SQLite
(`backend/prisma/dev.db`, gitignored); tests use a separate `test.db`.

## Models (12)

| Model | Purpose |
|---|---|
| User | All roles; donor fields (bloodGroup, available, weight, lastDonationDate, DOB) + org fields (organizationName), verified/isActive, lat/lng |
| RefreshToken | Rotating refresh tokens, SHA-256 hashed, revocable |
| PasswordResetToken | Hashed, expiring reset tokens |
| BloodRequest | Patient/group/component/units/urgency/location/status/fulfilment |
| Match | Ranked donor matches per request (score, distance, status) |
| RequestResponse | Donor responses, unique per donor+request (no duplicates) |
| Appointment | Donor ↔ hospital/blood-bank bookings |
| Inventory | Blood-bank lots by group/component/units/expiry |
| Dispatch | Issue records linked to inventory/request |
| Notification | Persisted notifications (also pushed via Socket.IO) |
| Donation | Donation history / collections |
| AuditLog | Admin/verification/issue/fulfilment audit trail |

Constraints: unique email/phone, unique donor response per request,
foreign keys throughout, indexes on status/group/role lookups. Inventory
issue uses a transaction with conditional decrements (see ARCHITECTURE.md).

## Switch to PostgreSQL (production)

1. In `schema.prisma` change `provider = "sqlite"` to
   `provider = "postgresql"`.
2. Set `DATABASE_URL="postgresql://user:password@host:5432/bloodbridge"`
   in `backend/.env`.
3. Run `npx prisma migrate dev` (or `db push` for a first deploy), then
   `npm run db:seed` only if you want demo data — never seed production
   with demo accounts.

Seed data (`prisma/seed.ts`) is demo-only and clearly separated: reseeding
resets demo records; do not run it against real production data.
