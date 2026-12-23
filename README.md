# 🩸 BloodBridge

Next-generation blood donation & management ecosystem connecting donors,
patients, hospitals, blood banks and administrators: emergency requests,
an ABO/Rh + eligibility + distance matching engine, transactional blood
inventory, appointments, real-time notifications and role-based dashboards.

> **Clinical disclaimer:** BloodBridge identifies *potential* donor matches
> only. Final transfusion compatibility and all clinical decisions remain
> with qualified healthcare professionals.

## Stack

- **Frontend:** React + Vite + TypeScript, Tailwind CSS, Framer Motion,
  Lucide, Recharts, Leaflet/OpenStreetMap, Socket.IO client
- **Backend:** Node.js + Express + TypeScript, JWT access/refresh,
  bcrypt hashing, zod validation, RBAC enforced server-side, rate limiting,
  Socket.IO
- **Database:** SQLite via Prisma locally (schema portable to PostgreSQL —
  see `docs/DATABASE.md`)

## Run locally (Windows PowerShell)

You need Node.js 18+ (`node --version` to check).

Terminal 1 — backend:

```powershell
cd bloodbridge\backend
Copy-Item .env.example .env
npm install
npm run db:push
npm run db:seed
npm run dev
```

Backend runs at `http://localhost:4000` (health: `/api/health`).

Terminal 2 — frontend (keep terminal 1 open):

```powershell
cd bloodbridge\frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

## Demo accounts (seed data, clearly demo)

Password for all: `Demo@1234`

| Role | Email |
|---|---|
| Donor (O+, verified, Ahmedabad) | donor@bloodbridge.demo |
| Patient / requester | patient@bloodbridge.demo |
| Hospital | hospital@bloodbridge.demo |
| Blood bank | bloodbank@bloodbridge.demo |
| Admin | admin@bloodbridge.demo |

Seed also creates 12 extra donors, 3 hospitals, 3 blood banks, inventory
across groups/components, sample requests/donations/appointments. Reseed
any time with `npm run db:seed` in `backend\` (demo data only, separate
from real records).

## Tests

```powershell
cd bloodbridge\backend; npm test     # 28 API/auth/matching/inventory tests
cd bloodbridge\frontend; npm test    # 11 component/unit tests
cd bloodbridge\frontend; npm run build
```

See `TEST_REPORT.md` for scenario mapping and real results.

## Docs

- `docs/ARCHITECTURE.md` — system design, matching engine, security
- `docs/API.md` — endpoint reference
- `docs/DATABASE.md` — schema and PostgreSQL switch
- `TEST_REPORT.md` — test execution report

## Honest limitations

- Email/SMS/OTP: service interface + console dev transport only.
  **Blocked by config** — no provider configured; nothing is actually sent.
  Password reset returns a `devResetToken` only outside production.
- Maps use Leaflet/OpenStreetMap (no API key). Google Maps is optional
  future config.
- SQLite is for local development; use PostgreSQL for production
  (instructions in `docs/DATABASE.md`).
- Document upload for requests is not implemented.
- Docker compose is provided but was not verified in this environment.
