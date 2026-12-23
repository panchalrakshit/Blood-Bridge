# BloodBridge API

Base `http://localhost:4000`. Envelope `{success:true,data}` /
`{success:false,error,code}`. Auth: `Authorization: Bearer <accessToken>`.
Roles: DONOR, PATIENT, HOSPITAL, BLOOD_BANK, ADMIN.
Blood groups A+/A−/B+/B−/AB+/AB−/O+/O−; components WHOLE_BLOOD, RBC,
PLASMA, PLATELETS; urgency LOW/MEDIUM/HIGH/CRITICAL; request status
OPEN/MATCHED/FULFILLED/CANCELLED/EXPIRED.

## Public
- `GET /api/health`
- `GET /api/public/stats` — donors/hospitals/bloodBanks/activeRequests/fulfilledRequests/unitsAvailable
- `GET /api/public/availability` — `[{bloodGroup,units}]`
- `GET /api/public/organizations?type=HOSPITAL|BLOOD_BANK`

## Auth
- `POST /api/auth/register` `{name,email,phone,password,role,bloodGroup?,city?,organizationName?,...}` (ADMIN self-register rejected)
- `POST /api/auth/login` · `POST /api/auth/refresh` `{refreshToken}` (rotates)
- `POST /api/auth/logout` `{refreshToken}`
- `POST /api/auth/forgot-password` `{email}` — dev transport; `devResetToken` only when NODE_ENV≠production
- `POST /api/auth/reset-password` `{token,newPassword}`
- `GET /api/auth/me` · `PATCH /api/profile`

## Requests & matching
- `GET /api/requests?status=&bloodGroup=&mine=true`
- `POST /api/requests` (PATIENT/HOSPITAL/ADMIN) — triggers matching + donor notifications
- `GET /api/requests/:id` — matches/responses, donor contact never exposed
- `PATCH /api/requests/:id/cancel` (owner/admin)
- `POST /api/requests/:id/respond` (DONOR; compatibility+eligibility checked; duplicate → 409)
- `PATCH /api/requests/:id/responses/:responseId` `{status:ACCEPTED|REJECTED|COMPLETED}` — COMPLETED records donation, updates last-donation date and fulfilment
- `GET /api/donor/nearby-requests` — compatible OPEN requests ranked

## Appointments
- `GET/POST /api/appointments` `{organizationId,date,timeSlot,notes}`
- `PATCH /api/appointments/:id/cancel`
- `GET /api/appointments/incoming` (org) · `PATCH /api/appointments/:id` `{status}`

## Inventory (BLOOD_BANK; ADMIN allowed)
- `GET /api/inventory?bloodGroup=&component=&mine=true`
- `POST /api/inventory` `{bloodGroup,component,units,expiryDate}`
- `PATCH /api/inventory/:id`
- `POST /api/inventory/issue` `{requestId?,bloodGroup,component,units}` — transactional FIFO, no negative/expired/double allocation (409 on violation)
- `GET /api/inventory/dispatches` · `GET /api/inventory/alerts` (low stock / expiring)

## Notifications & donations
- `GET /api/notifications` · `PATCH /api/notifications/:id/read` · `PATCH /api/notifications/read-all`
- `GET /api/donations`

## Admin & analytics
- `GET /api/admin/stats` · `GET /api/admin/users?role=` · `PATCH /api/admin/users/:id` `{verified,role,isActive}`
- `GET /api/admin/requests` · `GET /api/admin/audit-logs`
- `GET /api/admin/analytics` · `GET /api/analytics/overview` (hospital/bank own)
