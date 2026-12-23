# BloodBridge Test Report

Executed 23 Dec 2026 in the build environment. Only actually-run results
are marked passed.

## Automated suites

| Suite | Command | Result |
|---|---|---|
| Backend API/auth/authz/matching/inventory/concurrency | `cd backend; npm test` (vitest+supertest, separate test.db) | **28/28 passed** |
| Frontend unit/component | `cd frontend; npm test` (vitest+testing-library) | **11/11 passed** |
| Frontend production build | `cd frontend; npm run build` (tsc strict) | **Passed** |
| Backend build | `cd backend; npm run build` | **Passed** |

## Spec scenario mapping

| ID | Scenario | How verified | Expected | Actual | Status |
|---|---|---|---|---|---|
| S1 | New donor registration | Backend tests: register, duplicate email/phone rejected, bcrypt hash, login, role in token | 201, duplicates rejected, login works | As expected | ✅ Pass |
| S2 | Emergency blood request | Live run: patient created CRITICAL O+ request | 201, matching runs, donors notified | 201, matchCount 4, notifications persisted | ✅ Pass |
| S3 | Multiple donors respond | Backend tests + live duplicate respond | No duplicate responses, status updates, no over-allocation | Duplicate → 409, lifecycle to FULFILLED tested | ✅ Pass |
| S4 | Blood bank inventory | Backend tests: FIFO issue, over-issue, expired issue | Stock deducted; invalid issues 409, stock unchanged | As expected; live over-issue → 409 | ✅ Pass |
| S5 | Role-based security | Backend tests + live donor→admin | Unauthorized role → 403 server-side | 403 (admin + patient-issue cases) | ✅ Pass |
| S6 | Concurrent requests | Backend test: two simultaneous issues on limited stock | One succeeds, one 409, never negative | Stock ended at 1, never negative | ✅ Pass |
| S7 | Network failure | Frontend API client error handling + toasts; no live disconnect test | Clear error, safe retry | Implemented, not executed end-to-end | ⚠️ Implemented, not tested |
| S8 | Responsive UI | Tailwind responsive layouts; build + preview smoke HTTP 200 | No breakage desktop/tablet/mobile | Build/preview verified; no device-matrix run | ⚠️ Partially verified |

## Live integration checks (backend :4000 + frontend preview :5173)

- `GET /api/health` → ok; public stats: 13 donors, 3 hospitals,
  3 blood banks, 389 units available
- Demo logins (patient/donor/blood bank) succeeded
- Create CRITICAL request → 201, 4 matches; detail exposed no donor
  phone/email
- Donor respond → 201; duplicate respond → 409
- Donor calling admin stats → 403
- Blood-bank issue against request → 201; over-issue 9999 units → 409
- Donor notifications retrievable (2)
- Frontend preview → HTTP 200; demo DB reseeded clean afterwards

## Issues found & fixed during integration

1. Backend `npm start` pointed at `dist/index.js` but tsc emitted
   `dist/src/index.js` (rootDir). Fixed tsconfig rootDir/include; rebuilt
   and re-verified live.
2. Frontend appointment form sent `scheduledAt`; backend contract is
   `{date,timeSlot}`. Fixed payload; frontend tests/build re-passed.

## Not tested / blocked

- Email/SMS/OTP delivery: no provider configured (dev console transport).
- Docker compose: provided, not executed in this environment.
- Playwright/Cypress E2E and device-matrix responsive testing: not run.
- Load/performance testing: not run.
