# ClinicFlow — Dental Appointment Booking & WhatsApp Lead Dashboard

A mobile-first, dark-mode SaaS web application for local dental clinics to accept online bookings, prevent double-booking, and confirm leads in one tap via WhatsApp.

## Features

- **Public Customer Booking Page (`/`)**
  - High-trust clinic header with address, opening hours, and reception contact.
  - Guided 3-step flow: **Select Service** (with duration & price in `₹`) → **Pick Date & Available Time Slot** → **Patient Details**.
  - **Double-booking prevention**: time slots overlapping any non-cancelled appointment are blocked in the UI and re-validated atomically before saving in `src/services/storage.ts`.
  - **Instant WhatsApp Confirmation**: booking completion screen includes a pre-filled `wa.me` link containing booking ID, patient name, service, date, and time.
- **Admin Dashboard (`/admin`)**
  - PIN-protected login screen (default demo PIN: **`1234`**).
  - KPI strip: Today's Appointments, Pending Confirmations, Total Leads, Estimated Revenue (`₹`).
  - Appointment Manager table with search, date filter, status filter, status actions (**Confirm**, **Complete**, **Cancel**), JSON export, and demo reset.
  - One-click **Send Reminder** WhatsApp button on every booking row.
  - **Services & Slots** manager to add/edit/hide services, update pricing/durations, configure slot intervals, working days, breaks, and clinic WhatsApp number.
- **Dark-Mode Design System**
  - Layered slate palette (`#090D16` background, `#111827` panels, `#1A2333` hover).
  - Teal/cyan primary accents (`#14B8A6`) and rich emerald WhatsApp CTAs (`#10B981`).
  - `Plus Jakarta Sans` typography with `tabular-nums` on prices, dates, times, and KPIs.
  - Native `color-scheme: dark` calendar/time pickers.

## Tech Stack

- **React 18** + **TypeScript** + **Vite**
- **Tailwind CSS v3**
- **React Router v6** (with Cloudflare Pages SPA `_redirects`)
- **localStorage** data layer with pre-seeded demo data (architected for drop-in Supabase replacement)

## Folder Structure

```text
clinicflow/
├── public/
│   ├── _redirects              # SPA fallback for Cloudflare Pages
│   └── favicon.svg
├── src/
│   ├── components/
│   │   ├── admin/              # PinLogin, KpiCards, AppointmentTable, ServiceSlotManager
│   │   ├── booking/            # StepIndicator, ServiceStep, DateTimeStep, DetailsStep, ConfirmationView
│   │   └── ui/                 # Header, StatusBadge, Icons (WhatsApp + Logo)
│   ├── data/
│   │   └── seed.ts             # Pre-seeded dental services, clinic settings & dynamic appointments
│   ├── pages/
│   │   ├── BookingPage.tsx     # Public `/` route
│   │   └── AdminPage.tsx       # Protected `/admin` route
│   ├── services/
│   │   ├── auth.ts             # Session PIN gate (demo PIN: 1234)
│   │   └── storage.ts          # Clean ClinicStorageAdapter interface + localStorage impl
│   ├── types/
│   │   └── index.ts
│   ├── utils/
│   │   ├── currency.ts         # INR formatter & duration helper
│   │   ├── date.ts             # Local date & time formatting
│   │   ├── slots.ts            # Slot generation & interval overlap conflict detection
│   │   └── whatsapp.ts         # Pre-filled wa.me URL builders
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
└── wrangler.toml               # Cloudflare Pages configuration
```

## Run Locally

```bash
cd clinicflow
npm install
npm run dev
```

Open `http://localhost:5173` for the booking page and `http://localhost:5173/admin` for the dashboard (demo PIN: `1234`).

On Windows PowerShell where `npm.ps1` may be restricted by execution policy, use `npm.cmd`:

```powershell
cd clinicflow
npm.cmd install
npm.cmd run dev
```

## Build & Typecheck

```bash
npm run build
```

This runs `tsc --noEmit && vite build` and outputs the production bundle to `dist/`.

## Swapping localStorage for Supabase Later

All persistence is routed through `ClinicStorageAdapter` in [src/services/storage.ts](src/services/storage.ts). To connect Supabase:

1. Create `services`, `appointments`, and `clinic_settings` tables in Supabase.
2. Add a unique constraint / exclusion check on `(date, time_slot)` (or `tstzrange`) for non-cancelled bookings to enforce server-side conflict prevention.
3. Implement a `SupabaseStorageAdapter` matching `ClinicStorageAdapter` and export it from `src/services/storage.ts`.
4. Replace the demo PIN check in `src/services/auth.ts` with Supabase Auth (or a Cloudflare Worker/Pages Function).

## Deploy to Cloudflare Pages

### Option A: Git Integration (Recommended)
1. Push the `clinicflow/` directory to GitHub/GitLab.
2. In the **Cloudflare Dashboard** → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
3. Configure build settings:
   - **Root directory**: `clinicflow`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. Deploy! `public/_redirects` automatically handles SPA routing for `/admin`.

### Option B: Wrangler CLI
```bash
cd clinicflow
npm run build
npx wrangler pages deploy dist --project-name=clinicflow
```
