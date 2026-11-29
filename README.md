# Noor & Zari — Luxury Bridal & Wedding Dress Rental Platform

> **Look Like a Dream. Pay Only for the Occasion.**

Full-stack e-commerce couture rental platform built with **React 19 + Vite + Tailwind CSS v4** on the frontend and **Node.js (24.x) + Express + Dual-Mode SQLite (Local `node:sqlite` / Free Turso Cloud)** on the backend.

## Features
- **11 Wedding & Bridal Categories**: Bridal Lehenga, Wedding Gowns, Reception Dresses, Engagement Outfits, Mehndi Outfits, Haldi Outfits, Sangeet Dresses, Party Wear, Designer Sarees, Indo-Western Dresses, and Men's Wedding Wear.
- **Real-Time Booking & Double-Book Prevention**: Atomic transactions verify per-size stock across overlapping dates (`3 / 5 / 7`-day rentals) and validate backend quotes, coupons, and past-date restrictions.
- **Smart Size Check & Virtual Fit Studio**: Custom measurement profile (`Bust`, `Waist`, `Hip`, `Shoulder`, `Height`), size recommendation, and client-side photo preview overlay.
- **Complete Your Look**: Add bridal/party makeup, hairstyling, Kundan Polki jewellery, dupatta draping, and stylist consultations during booking.
- **Delivery & Returns**: PIN-code serviceability check (30-min Express shown only when zone, rider partner, and hub stock match), order milestone tracking, doorstep return scheduling, and deposit refund management.
- **Admin Dashboard (`/admin`)**: Add outfits, upload images, change individual 3d/5d/7d/deposit/MRP rates inline, bulk-adjust seasonal rates by `%`, manage categories, bookings, delivery zones, returns, coupons, and support tickets.

## Local Development

```bash
npm run install:all
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000` (`GET /api/health`)

### Seeded Demo Accounts
- **Admin**: `admin@noorandzari.in` / `Admin@Noor2026`
- **Customer**: `meera@example.com` / `Bride@2026`

*(Change these passwords via My Account → Security & Password before public launch.)*

---

## 100% Free Deployment Guide ($0 / Month)

Every piece of this stack runs on **free-forever tiers** with zero credit card required:
- **Database**: **Turso** Free Starter (5 GB cloud SQLite, permanent data storage)
- **Hosting Option 1 (All-in-One)**: **Vercel** Free Hobby (serves both Frontend + `/api/*` Serverless Express)
- **Hosting Option 2 (Split)**: **Vercel** Free (Frontend) + **Render** Free Web Service (Backend)

### Step 1 — Create Free Persistent Database on Turso (`$0`)
1. Sign up free at **https://turso.tech** (GitHub login, no card required).
2. Create a database (e.g. `noor-and-zari`).
3. Copy:
   - `TURSO_DATABASE_URL` (`libsql://...turso.io`)
   - `TURSO_AUTH_TOKEN` (create a read/write token)
*(The app automatically creates all 16 tables and seeds outfits/admin on the first API call!)*

### Step 2 — Push Code to GitHub
Push this folder to a GitHub repository (`.gitignore` excludes `.env`, `node_modules`, `client/dist`, and local `.sqlite` files).

### Step 3A — Deploy All-in-One on Vercel Free (`$0` — Easiest)
1. Import your GitHub repo in **https://vercel.com**.
2. Keep defaults from `vercel.json` (`npm --prefix client install && npm --prefix client run build`, output `client/dist`).
3. Add Environment Variables in Vercel:
   - `NODE_ENV=production`
   - `JWT_SECRET=<long-random-secret>`
   - `TURSO_DATABASE_URL=<your-turso-url>`
   - `TURSO_AUTH_TOKEN=<your-turso-token>`
   - `INLINE_UPLOADS=true`
4. Deploy! Open `https://<your-app>.vercel.app/api/health` and confirm `"persistentStorage":true` and `"storageMode":"turso-cloud-sqlite"`.

### Step 3B — Or Split Deploy: Render Free Backend + Vercel Free Frontend (`$0`)
1. **Render Free Web Service** (uses `render.yaml` with `plan: free`):
   - Connect GitHub repo → Build: `npm install && npm run build` → Start: `npm start`.
   - Set env vars: `NODE_ENV=production`, `JWT_SECRET`, `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `INLINE_UPLOADS=true`, `APP_URL=https://<your-render-app>.onrender.com`.
2. **Vercel Free Frontend**:
   - Import GitHub repo → set `VITE_API_URL=https://<your-render-app>.onrender.com`.
3. Back in **Render**, set `CORS_ORIGIN=https://<your-vercel-app>.vercel.app` and `FRONTEND_URL=https://<your-vercel-app>.vercel.app`.
