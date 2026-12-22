# Deploying Aurelia Grand HMS on Render

This project ships with a ready-to-use Render Blueprint ([render.yaml](render.yaml)) that provisions:
1. **`hms-db`** — Render PostgreSQL (Free)
2. **`hms-backend`** — FastAPI Web Service (Free, auto-runs tables + idempotent seed on empty DB)
3. **`hms-frontend`** — React (Vite) Static Site with SPA refresh rewrites

---

## 1. Push the Project to GitHub (Windows PowerShell)

Create an empty repository on GitHub (do **not** initialize with README), then run:

```powershell
cd "c:\Desktop\Hotel manage"
git init
git add .
git status   # Confirm .env, node_modules, .venv, and *.db are NOT listed
git commit -m "Initial commit: Full-stack HMS ready for Render"
git branch -M main
git remote add origin https://github.com/vadiyaom/Hotel-management.git
git push -u origin main
```

---

## 2. Deploy in One Click via Render Blueprint

1. Sign in to https://dashboard.render.com/
2. Click **New +** → **Blueprint**.
3. Connect your GitHub repository — Render automatically detects `render.yaml`.
4. During setup, Render will ask for two `sync: false` environment variables:
   - On **`hms-backend`** → `CORS_ORIGINS`: temporarily enter `http://localhost:5173` (you'll update it right after getting the frontend URL).
   - On **`hms-frontend`** → `VITE_API_URL`: leave placeholder for a minute if the backend URL isn't assigned yet, or update right after creation.
5. Click **Apply** and wait for `hms-db`, `hms-backend`, and `hms-frontend` to finish deploying.

*(Manual alternative: create a PostgreSQL DB, a Python Web Service with Root Directory `backend`, Build `pip install -r requirements.txt`, Start `bash start.sh`, Health Check `/api/v1/health`, and a Static Site with Root Directory `frontend`, Build `npm install && npm run build`, Publish `dist`, and Rewrite `/*` → `/index.html`.)*

---

## 3. Link the Live Frontend & Backend URLs

1. Copy your deployed backend URL, e.g. `https://hms-backend.onrender.com`.
2. In **`hms-frontend` → Environment**, set:
   - `VITE_API_URL` = `https://hms-backend.onrender.com/api/v1`
   - Click **Save, rebuild, and deploy** (Vite bakes `VITE_API_URL` at build time!).
3. Copy your deployed frontend URL, e.g. `https://hms-frontend.onrender.com`.
4. In **`hms-backend` → Environment**, set:
   - `CORS_ORIGINS` = `https://hms-frontend.onrender.com,http://localhost:5173`
   - Click **Save Changes** (auto-restarts backend).

*(Verify backend health anytime at `https://<your-backend>.onrender.com/api/v1/health` → `{"status": "ok", ...}`.)*

---

## 4. Test the Live App in Chrome

Open `https://<your-frontend>.onrender.com` in Chrome:

1. **Public pages:** Browse `/`, `/rooms`, `/offers`, `/contact`, and refresh directly on `/rooms` to confirm SPA rewrites work (no 404).
2. **Guest login & flow:** Visit `/login`, click **Guest** (`guest@hotel.com` / `Password@123`), open `/guest/bookings`, click **Pay Now** on the `PENDING` booking, test UPI QR / Card / NetBanking / Wallet in Mock Mode, and click **Download PDF Invoice** to verify `invoice-INV-....pdf` downloads cleanly.
3. **Admin flow:** Sign out, log in with **Admin** (`admin@hotel.com` / `Password@123`), check `/admin` KPIs & Recharts charts, `/admin/rooms`, `/admin/bookings`, `/admin/coupons`, `/admin/reviews`, and `/admin/support`.

### Demo Credentials (Auto-Seeded on First Boot)
- **Admin:** `admin@hotel.com` / `Password@123`
- **Staff:** `staff@hotel.com` / `Password@123`
- **Guest:** `guest@hotel.com` / `Password@123`
- **Guest 2:** `priya@hotel.com` / `Password@123`

---

## 5. Important Render Free-Tier Notes
- **Cold Starts:** Render free-tier web services spin down after ~15 minutes of inactivity. The first request after sleep takes **~30–60 seconds** to wake up.
- **Ephemeral Uploads:** Local files uploaded to `backend/uploads/rooms/` are cleared whenever the free-tier instance restarts or redeploys. For permanent custom room photos in production, paste external HTTPS image URLs (Cloudinary, S3, Unsplash) or attach a Render Persistent Disk.
- **Live Payments:** Keep `MOCK_PAYMENTS=true` for demo/testing. To enable live Razorpay/Stripe test keys, set `MOCK_PAYMENTS=false` and add `RAZORPAY_KEY_ID` + `RAZORPAY_KEY_SECRET` (or `PAYMENT_PROVIDER=stripe` + `STRIPE_SECRET_KEY`) in `hms-backend` Environment variables.
