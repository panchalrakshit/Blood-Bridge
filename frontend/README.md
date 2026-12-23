# BloodBridge — Frontend

React + Vite + TypeScript + Tailwind CSS (v3, class dark mode) + Framer Motion + Lucide + Recharts + React Router + Socket.IO client + Leaflet/OpenStreetMap.

## Run

```bash
npm install
cp .env.example .env   # VITE_API_URL, defaults to http://localhost:4000
npm run dev            # http://localhost:5173
npm run build          # tsc --noEmit && vite build
npm test               # vitest (compatibility, validation, UI components)
```

## Notes

- API envelope `{ success, data, error }` is unwrapped in `src/lib/api.ts`; bearer token in localStorage with one refresh retry on 401 (`POST /api/auth/refresh`).
- Socket.IO connects to `VITE_API_URL` with `auth: { token }`; `notification` events become toasts and refresh the bell badge.
- Demo quick-login buttons on `/login` fill seeded demo accounts (password `Demo@1234`): donor/patient/hospital/bloodbank/admin @bloodbridge.demo.
- Dark/light toggle persists to `localStorage` (`bb-theme`), dark by default.
- Testimonials on the landing page are labelled illustrative. Availability/eligibility are guidance only; clinical decisions rest with medical professionals.
