# Deployment Guide (Vercel + Railway + Persistent SQLite)

Architecture split:
- **Frontend (`frontend/`)**: Deployed on **Vercel** (`VITE_API_URL` points to Railway API).
- **Backend (`backend/`)**: Deployed on **Railway** as a **single-instance** Node service with **SQLite** stored on a Railway Persistent Volume (`DB_PATH=/data/event_booking.db`).
- **Maps & Geocoding**: Uses **Leaflet + OpenStreetMap + Nominatim** (`https://nominatim.openstreetmap.org`) and external Google Maps link URLs — **no API keys are required**.

---

## 1. Backend on Railway (`backend/`)

### Build & Start Settings
- **Root Directory**: `backend`
- **Node Version**: `22` (pinned via `backend/.node-version`)
- **Build Command**: `npm ci --include=dev && npm run build` *(use `--include=dev` on Render/Railway when `NODE_ENV=production` is set during build so `typescript` `5.9.3` and `@types/*` are installed instead of falling back to a global compiler)*
- **Start Command**: `npm start` *(runs `node dist/server.js`, executes idempotent SQLite migrations automatically on boot, enables WAL mode and `foreign_keys = ON`, and creates the DB parent folder if missing)*
- **Health Check Path**: `/api/health` *(verifies both Express and SQLite `SELECT 1` reachability; returns HTTP `200` when healthy)*
- **Replicas / Scaling**: **Keep strictly at 1 instance.** SQLite WAL locks work only on a single attached filesystem; horizontal multi-replica scaling against one file or local disk will fail or diverge.

### Free Demo Alternative: Render Web Service (No Credit Card)
If hosting a live demo on Render's Free tier (`750 hrs/month`, ephemeral filesystem):
- Set **Root Directory** to `backend`, **Build Command** to `npm ci --include=dev && npm run build`, and **Start Command** to `npm start`.
- Set `DB_PATH=/tmp/event_booking.db`, `NODE_ENV=production`, `JWT_SECRET`, `CORS_ORIGIN`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`.
- Note: Render Free does not include a persistent disk, so `/tmp/event_booking.db` resets when the container sleeps or redeploys; `server.ts` automatically runs migrations and seeds the configured admin + starter events on every boot.

### Attach Persistent Volume
1. In your Railway backend service, open **Volumes** → **Add Volume**.
2. Set the **Mount Path** to `/data`.
3. Add environment variable `DB_PATH=/data/event_booking.db`.

### Required Railway Environment Variables
| Variable | Example Value | Notes |
| :--- | :--- | :--- |
| `NODE_ENV` | `production` | Enables fail-fast guard requiring `JWT_SECRET` |
| `PORT` | `4000` | Railway overrides automatically via `PORT` |
| `JWT_SECRET` | `$(openssl rand -hex 32)` | Required in production; server exits cleanly if missing |
| `DB_PATH` | `/data/event_booking.db` | Must point inside the mounted Railway volume |
| `CORS_ORIGIN` | `https://your-app.vercel.app` | Exact Vercel origin (comma-separated if multiple) |
| `ADMIN_NAME` | `PassHarbor Admin` | Optional display name |
| `ADMIN_EMAIL` | `admin@yourdomain.com` | Admin account email |
| `ADMIN_PASSWORD` | `StrongProdPass@2027` | Admin password (min 6 chars) |

### Provisioning Admin Credentials in Production
Once deployed with the volume attached and env vars configured, open a Railway shell (`railway run` or the dashboard terminal inside `backend/`) and run:
```bash
npm run create-admin:prod
```
*(You can also pass explicit overrides: `node dist/db/createAdmin.js --email ops@yourdomain.com --password StrongPass@2027 --name "Ops Admin"`.)*

### Backing Up the SQLite Database
Never copy `.db` naively while writes are active without including `-wal`, or use SQLite's online `.backup` API:
```bash
# Safe live backup from Railway shell (creates a clean standalone snapshot):
node -e "const DB=require('better-sqlite3'); new DB('/data/event_booking.db').backup('/tmp/event_booking_backup.db').then(()=>console.log('Backup complete'))"
```
You can also schedule **Railway Volume Snapshots** from the service's Volume tab.

---

## 2. Frontend on Vercel (`frontend/`)

### Project & Build Settings
- **Framework Preset**: `Vite`
- **Root Directory**: `frontend`
- **Install Command**: `npm ci`
- **Build Command**: `npm run build`
- **Output Directory**: `dist`

### Environment Variables
| Variable | Example Value |
| :--- | :--- |
| `VITE_API_URL` | `https://your-backend-service.up.railway.app` |

*(No SPA rewrite config changes are strictly needed unless deep-linking on Vercel: add a `frontend/vercel.json` with `{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }` if you want direct browser refreshes on `/events/:id` or `/bookings` to resolve cleanly to `index.html`.)*

---

## 3. Why SQLite Cannot Run on Vercel Serverless (and Postgres Upgrade Path)

- **Why not SQLite on Vercel/serverless?** Serverless functions spin up isolated, short-lived, read-only containers (`/tmp` is ephemeral and wiped on cold starts or split across concurrent lambdas). Writes to a local `.db` file vanish or corrupt when multiple invocations execute concurrently.
- **Upgrade Path to PostgreSQL**:
  - Domain services (`AuthService`, `EventService`, `BookingService`) depend exclusively on repository interfaces in `backend/src/ports/index.ts` (`IUserRepository`, `IEventRepository`, `IBookingRepository`) — zero direct SQLite imports live inside controllers or services.
  - To migrate to Postgres (e.g., Railway Postgres or Neon/Supabase):
    1. Install `pg` (or Prisma/Drizzle).
    2. Convert `001`–`003` SQLite DDL migrations to Postgres DDL (replacing `TEXT` timestamps with `TIMESTAMPTZ`, `COLLATE NOCASE` with `CITEXT` or `LOWER(...)` indexes).
    3. Write Postgres implementations of `IUserRepository`, `IEventRepository`, and `IBookingRepository` using `SELECT ... FOR UPDATE` inside `BEGIN ... COMMIT` transactions instead of `db.transaction(...).immediate()`.
    4. Wire the Postgres repositories inside `backend/src/container.ts`.
