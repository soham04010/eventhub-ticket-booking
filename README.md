# EventPulse — Event Ticket Booking System

[![CI](https://github.com/soham04010/eventhub-ticket-booking/actions/workflows/ci.yml/badge.svg)](https://github.com/soham04010/eventhub-ticket-booking/actions/workflows/ci.yml)

**EventPulse** is a full-stack Event Ticket Booking System engineered with **Test-Driven Development (TDD)**, clean layered architecture (`routes -> controllers -> services -> ports -> repositories`), and persistent **SQLite** ACID transactions. Users can browse upcoming events, filter across multiple criteria with pagination and sorting, book tickets atomically without overselling, and cancel bookings prior to event start; administrators manage event inventory and seat capacity through protected endpoints and a role-gated Admin Console.

- **Repository**: [https://github.com/soham04010/eventhub-ticket-booking](https://github.com/soham04010/eventhub-ticket-booking) (`git clone https://github.com/soham04010/eventhub-ticket-booking.git`)
- **Author**: [@soham04010](https://github.com/soham04010)

---

## Feature List

- **Authentication & Role-Based Access Control**:
  - Registration (`POST /api/auth/register`), login (`POST /api/auth/login`), and profile lookup (`GET /api/auth/me`) using JWT Bearer tokens and bcrypt password hashing.
  - Public registration strictly assigns `USER` role (ignoring forged `role` fields); event creation, updates, deletion, and seat additions enforce `ADMIN` authorization.
- **Event Discovery, Search, Pagination & Sorting**:
  - Paginated upcoming event feed (`GET /api/events`) and multi-criteria filtering (`GET /api/events/search`) by `name`, `venue`, `category`, `startDate`/`endDate` (including `YYYY-MM-DD` UTC day bounds), `minPrice`/`maxPrice`, `sortBy`, `sortOrder`, `page`, `limit`, and `total` / `totalPages`.
  - Canonical UTC ISO-8601 datetime validation and normalization (rejecting invalid calendar dates like Feb 30).
- **Concurrency-Safe Ticket Booking & Cancellation**:
  - Atomic `BEGIN IMMEDIATE` SQLite transactions (`BookingRepository`) with conditional `UPDATE ... WHERE seats_available >= ?` and `changes` row verification to prevent overselling under concurrent requests.
  - Historical `totalPrice` locked at booking time (`ticketPrice * tickets`).
  - Owner-only cancellation (`POST /api/bookings/:id/cancel`) gated before event start (`dateTime > now`), guarded against double cancellation (`WHERE status = 'confirmed'`), restoring seats atomically.
- **Defense-in-Depth & API Documentation**:
  - Database-level SQLite `CHECK` constraints, foreign keys, `LOWER(TRIM(event_code))` unique index, and indexed search columns managed via idempotent `schema_migrations`.
  - `helmet` security headers, strict `CORS_ORIGIN` allowlist, `/api/auth` rate limiting, and clock-driven login brute-force lockout (`LoginThrottle`).
  - Standardized `{ error: { code, message, details } }` error envelope and live OpenAPI 3.0.3 Swagger UI served at `/api/docs`.
- **Accessible React + Tailwind SPA**:
  - Responsive layouts (`360px`, `768px`, `1280px`), ticket stepper bounded by `[1, seatsAvailable]` with live total price, disabled button tooltips explaining *Sold out* / *Event has started*, skeleton loading states, optimistic cancellation with API-failure rollback, accessible confirmation dialogs, focus-trapped modals, `prefers-reduced-motion`, and zero `axe-core` violations in component tests.

---

## Architecture Diagram

The backend follows Dependency Inversion (`ports/index.ts`) wired through a single composition root (`container.ts`), while `app.ts` handles HTTP middleware, rate limiting, Swagger UI, and Express router mounting:

```mermaid
flowchart LR
  SPA["React 19 + Tailwind CSS SPA (Vite :5173)"] -->|"/api proxy (VITE_API_URL)"| App["Express App (app.ts): Helmet, CORS, JSON, Rate Limit"]

  App --> Docs["OpenAPI 3.0.3 & Swagger UI (/api/docs, /api/docs.json)"]
  App --> Routes["Routers (auth, events, bookings) + JWT/Admin Middleware"]
  Container["DI Container (container.ts)"] -.->|"wires"| Routes

  Routes --> Controllers["Thin Controllers + controllerUtils.ts"]
  Controllers --> Validation["Shared Validation (validation/schemas.ts)"]
  Controllers --> Services["Domain Services (Auth, Event, Booking) + Clock"]

  Services --> Ports["Ports / Interfaces (ports/index.ts): Repos, Hasher, Token, Throttle"]
  Ports --> Security["Security Providers (Bcrypt, JWT, LoginThrottle)"]
  Ports --> Repos["SQLite Repositories (User, Event, Booking BEGIN IMMEDIATE)"]

  Repos --> DB[("Persistent SQLite DB (WAL + migrations.ts)")]
```

---

## Entity-Relationship Diagram

Schema defined in [`backend/src/db/migrations.ts`](backend/src/db/migrations.ts) (`001_initial_schema`, `002_search_indexes_and_event_code_normalization`, `003_event_details_performers_and_location`, `004_pricing_and_price_history`, `005_booking_ticket_code_and_check_in`):

```mermaid
erDiagram
  USERS {
    TEXT id PK
    TEXT name "NOT NULL"
    TEXT email UK "NOT NULL, COLLATE NOCASE"
    TEXT password_hash "NOT NULL"
    TEXT role "USER | ADMIN (CHECK)"
    TEXT created_at "UTC ISO-8601"
  }

  EVENTS {
    TEXT id PK
    TEXT event_code UK "UNIQUE COLLATE NOCASE + LOWER(TRIM(event_code))"
    TEXT name "NOT NULL (indexed)"
    TEXT venue "NOT NULL (indexed)"
    TEXT category "NOT NULL (indexed)"
    TEXT date_time "UTC ISO-8601 (indexed)"
    REAL ticket_price "CHECK >= 0 (indexed)"
    REAL original_price "nullable, CHECK > ticket_price"
    INTEGER seats_available "CHECK >= 0"
    TEXT description "nullable, <= 2000 chars"
    TEXT address "nullable"
    REAL latitude "nullable, -90..90 (paired w/ lng)"
    REAL longitude "nullable, -180..180 (paired w/ lat)"
    TEXT created_at "UTC ISO-8601"
    TEXT updated_at "UTC ISO-8601"
  }

  EVENT_PERFORMERS {
    TEXT id PK
    TEXT event_id FK "REFERENCES events(id) ON DELETE CASCADE"
    TEXT name "NOT NULL, trimmed <= 100 chars"
    TEXT role "speaker | band | artist | performer | host | guest"
    INTEGER display_order "NOT NULL"
  }

  BOOKINGS {
    TEXT id PK
    TEXT user_id FK "REFERENCES users(id) ON DELETE CASCADE"
    TEXT event_id FK "REFERENCES events(id) ON DELETE CASCADE"
    INTEGER tickets "CHECK >= 1"
    REAL total_price "CHECK >= 0"
    TEXT booked_at "UTC ISO-8601"
    TEXT status "confirmed | cancelled (CHECK)"
    TEXT ticket_code UK "NOT NULL on new, EVT-XXXX-XXXX"
    TEXT checked_in_at "nullable UTC ISO-8601"
  }

  PRICE_HISTORY {
    TEXT id PK
    TEXT event_id FK "REFERENCES events(id) ON DELETE CASCADE"
    REAL old_price "CHECK >= 0"
    REAL new_price "CHECK >= 0"
    TEXT changed_at "UTC ISO-8601"
    TEXT changed_by "admin user id"
  }

  SCHEMA_MIGRATIONS {
    TEXT id PK
    TEXT applied_at "UTC ISO-8601"
  }

  USERS ||--o{ BOOKINGS : "places"
  EVENTS ||--o{ BOOKINGS : "allocates seats for"
  EVENTS ||--o{ EVENT_PERFORMERS : "features"
  EVENTS ||--o{ PRICE_HISTORY : "logs price changes for"
```

---

## Business Rules Mapped to Proving Tests

| Business Rule / Requirement | Enforcement Layer(s) | Test File | Exact Test Case(s) Proving Rule |
| :--- | :--- | :--- | :--- |
| **User Registration, Login & Role Safety** | `AuthService`, `UserRepository`, `BcryptPasswordHasher`, `JwtTokenService`, `authenticate` | [`backend/tests/auth.test.ts`](backend/tests/auth.test.ts) | `registers a new user and returns a JWT token without password`; `rejects duplicate email registration (case-insensitive)`; `always assigns USER role even if role is supplied in payload`; `returns 404 USER_NOT_FOUND if the token user no longer exists in the database` |
| **Admin-Only Event Mutations & Auth Guards** | `authenticate`, `requireAdmin` on `POST/PUT/DELETE /api/events` & `POST /api/events/:id/add-seats` | [`backend/tests/events.test.ts`](backend/tests/events.test.ts), [`backend/tests/bookings.test.ts`](backend/tests/bookings.test.ts), [`e2e/booking-flow.spec.ts`](e2e/booking-flow.spec.ts) | `rejects unauthenticated requests to all event endpoints with 401`; `rejects non-admin users on POST, PUT, DELETE event routes with 403`; `allows admin to add seats and rejects non-admin users with 403`; `full lifecycle...` |
| **Unique Event Code (Case/Whitespace-Normalized)** | `EventService` (`409 EVENT_CODE_TAKEN`) + SQLite `idx_events_event_code_normalized` | [`backend/tests/events.test.ts`](backend/tests/events.test.ts), [`backend/tests/database.test.ts`](backend/tests/database.test.ts) | `rejects duplicate eventCode (case-insensitive) with 409`; `rejects updating an eventCode to one belonging to another event with 409`; `enforces UNIQUE(event_code) case-insensitively and ignoring surrounding whitespace in SQLite` |
| **Ticket Count Validation & Non-Negative Seats** | `validation/schemas.ts`, `BookingRepository`, SQLite `CHECK(seats_available >= 0)` | [`backend/tests/bookings.test.ts`](backend/tests/bookings.test.ts), [`backend/tests/database.test.ts`](backend/tests/database.test.ts) | `rejects invalid ticket counts (0, negative, float, non-numeric) without altering seatsAvailable`; `rejects booking more tickets than seatsAvailable without changing seatsAvailable`; `enforces CHECK(seats_available >= 0) directly in SQLite even when service code is bypassed` |
| **No Overselling Under Concurrency** | `BEGIN IMMEDIATE` transaction + `UPDATE ... WHERE seats_available >= ?` + `changes` check | [`backend/tests/bookings.test.ts`](backend/tests/bookings.test.ts) | `never oversells when 30 concurrent booking requests target an event with 5 seats` |
| **No Past Events & Deterministic UTC Boundaries** | UTC normalization (`validation/schemas.ts`) + injectable `Clock` (`<= nowMs`) | [`backend/tests/bookings.test.ts`](backend/tests/bookings.test.ts), [`backend/tests/timeBoundaries.test.ts`](backend/tests/timeBoundaries.test.ts) | `rejects booking an event whose dateTime has already passed`; `normalizes offset and naive ISO datetimes to canonical UTC ISO-8601 strings`; `rejects impossible calendar dates such as Feb 30`; `handles one second before, exact start second (now == start), and one second after deterministically` |
| **Immutable Booking Record & Historical Pricing** | `BookingRepository.createBookingAtomic` persists snapshot `total_price = ticket_price * tickets` | [`backend/tests/bookings.test.ts`](backend/tests/bookings.test.ts), [`backend/tests/database.test.ts`](backend/tests/database.test.ts) | `books tickets, calculates totalPrice, stores confirmed booking, and decrements seatsAvailable`; `preserves historical booking totalPrice even if event ticketPrice changes later`; `enforces CHECK on booking status and ticket count directly in SQLite` |
| **Owner-Only Pre-Start Cancel & No Double-Cancel** | `BookingRepository.cancelBookingAtomic` (`user_id`, `dateTime > now`, `WHERE status = 'confirmed'`) | [`backend/tests/bookings.test.ts`](backend/tests/bookings.test.ts) | `cancels a booking for its owner, returns seats, and blocks cancelling twice`; `prevents another user (even admin) from cancelling someone else booking (403)`; `prevents cancelling a booking after the event has already started`; `restores seats only once under parallel double-cancel requests` |
| **Upcoming Listing, Search, Pagination & Sorting** | `EventService` + `EventRepository` parameterized queries & indexes | [`backend/tests/events.test.ts`](backend/tests/events.test.ts) | `returns only upcoming events sorted chronologically by dateTime`; `supports pagination, sorting, and total count on GET /api/events`; `filters by name, venue, and category`; `filters by price range and date range`; `paginates and sorts search results with filtered total count`; `supports date-only YYYY-MM-DD search bounds covering the full UTC day` |
| **Error Envelope, Rate Limit, Lockout & OpenAPI** | `errorHandler`, `helmet`, `cors`, `express-rate-limit`, `LoginThrottle`, `spec.ts` + `routeIntrospector.ts` | [`backend/tests/security.test.ts`](backend/tests/security.test.ts), [`backend/tests/openapi.test.ts`](backend/tests/openapi.test.ts), [`frontend/tests/apiClient.test.ts`](frontend/tests/apiClient.test.ts) | `sets Helmet security headers and strips X-Powered-By`; `allows configured CORS origins and blocks unauthorized origins`; `returns 429 RATE_LIMIT_EXCEEDED after exceeding auth request threshold`; `locks account after repeated failed logins and unlocks after lockout duration via injectable clock`; `fails drift detection if a route exists in the Express router but not in the OpenAPI spec`; `maps INSUFFICIENT_SEATS... cleanly` |
| **Price Changes, Discount Guard & Price History** | `EventService` (`markAsDiscount` only lowers `original_price`), SQLite `trg_events_original_price_*` (`original_price > ticket_price`), atomic `price_history` write + `409 PRICE_CHANGED` guard (`BookingRepository`), admin-only `GET /api/events/:id/price-history` | [`backend/tests/pricingAndUrgency.test.ts`](backend/tests/pricingAndUrgency.test.ts), [`frontend/tests/PricingAndUrgency.test.tsx`](frontend/tests/PricingAndUrgency.test.tsx) | `supports price decrease with markAsDiscount=true, clears originalPrice when false or increased...`; `enforces original_price > ticket_price at the SQLite DB level even when service is bypassed`; `records price_history on every price change in one atomic transaction, rolls back on failure, restricts history route to admins, and preserves old bookings`; `rejects booking with 409 PRICE_CHANGED and leaves seats intact when expectedPrice is stale`; RTL `PriceTag`, `PRICE_CHANGED`, & admin discount preview tests |
| **Server-Side Urgency Thresholds (`URGENCY_THRESHOLDS`)** | `backend/src/config/urgency.ts` (`sold_out`: 0 seats; `almost_gone`: `<= 5` seats OR `<= 10%` capacity; `selling_fast`: `>= 70%` sold OR `>= 10` confirmed in last 24h; `filling_up`: `>= 40%` sold; `startsInLabel` `<= 7` days via injectable `Clock`; cancelled & `> 24h` bookings excluded) | [`backend/tests/pricingAndUrgency.test.ts`](backend/tests/pricingAndUrgency.test.ts), [`frontend/tests/PricingAndUrgency.test.tsx`](frontend/tests/PricingAndUrgency.test.tsx) | `exposes tunable urgency constants and computes sold_out, almost_gone, selling_fast, filling_up, none boundaries accurately`; `lowers urgency level when add-seats increases capacity and computes startsInLabel within 7 days`; RTL `UrgencyBadge` & `EventCard` progress bar / `>= 3` 24h threshold tests |
| **Unique Ticket Codes, Check-In & Ticket Privacy** | `ticketCode.ts` (`crypto.randomInt` over unambiguous `EVT-XXXX-XXXX`, <=5 retry rollback), Migration `005` backfill + trigger, owner-only `GET /api/bookings/:id`, rate-limited admin `GET/POST /api/tickets/:code`, reject cancel after check-in (`409 TICKET_ALREADY_CHECKED_IN`) | [`backend/tests/ticketCodesAndCheckIn.test.ts`](backend/tests/ticketCodesAndCheckIn.test.ts), [`frontend/tests/TicketAndVerify.test.tsx`](frontend/tests/TicketAndVerify.test.tsx) | `generates EVT-XXXX-XXXX codes...`; `retries up to 5 times on unique collision and leaves seats intact if all retries fail`; `backfills unique ticket codes onto existing bookings in a pre-005 DB...`; `enforces owner-only GET /api/bookings/:id...`; `restricts GET/POST /api/tickets/:code to admins, checks in once via clock, blocks double check-in, blocks cancel after check-in, and marks cancelled tickets invalid`; RTL `TicketViewPage` & `VerifyTicketsPage` tests |
| **Frontend Workflows, Stepper, Accessibility & E2E** | React SPA components, `useFocusTrap`, `ConfirmDialog`, optimistic rollback | [`frontend/tests/*.test.tsx`](frontend/tests/), [`e2e/booking-flow.spec.ts`](e2e/booking-flow.spec.ts) | `displays events, disables Book button with explicit tooltip reasons, and passes axe audit`; `renders ticket stepper with min/max bounds, traps focus in modal, and submits chosen count`; `requires confirm dialog before cancelling upcoming confirmed booking and passes axe audit`; `renders semantic landmarks, aria-current nav, and rolls back optimistic cancel on API failure`; Playwright `full lifecycle...` |

---

## Setup for Backend & Frontend

### Prerequisites
- **Node.js** v20+ (verified on v24.11.1; CI runs Node 22)
- **npm** v10+

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/soham04010/eventhub-ticket-booking.git
cd eventhub-ticket-booking
npm run install:all
```

### 2. Configure Environment Files (`.env.example`)

Copy the provided templates for both backend and frontend:

```bash
# Windows PowerShell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env

# macOS / Linux
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

- **[`backend/.env.example`](backend/.env.example)**:
  ```env
  PORT=4000
  NODE_ENV=development
  # Required in production (backend fails fast if omitted when NODE_ENV=production)
  JWT_SECRET=replace-with-a-strong-random-secret
  # SQLite file path (in Railway production, mount a volume at /data and set DB_PATH=/data/event_booking.db)
  DB_PATH=./data/event_booking.db
  CORS_ORIGIN=http://localhost:5173
  AUTH_RATE_LIMIT_WINDOW_MS=900000
  AUTH_RATE_LIMIT_MAX=100
  MAX_LOGIN_ATTEMPTS=5
  LOGIN_LOCKOUT_MS=900000

  # Bootstrap / create-admin credentials
  ADMIN_NAME=PassHarbor Admin
  ADMIN_EMAIL=admin@passharbor.com
  ADMIN_PASSWORD=Admin@PassHarbor2027!
  ```
- **[`frontend/.env.example`](frontend/.env.example)**:
  ```env
  # Backend API base URL (leave unset in local Vite dev to use proxy; set to live backend URL on Vercel)
  VITE_API_URL=http://localhost:4000
  ```

### 3. Seed & Run Locally
```bash
npm run seed          # Optional: seeds initial admin/user accounts & upcoming events when DB is empty
npm run dev:backend   # Terminal 1 -> Express API on http://localhost:4000
npm run dev:frontend  # Terminal 2 -> React + Vite SPA on http://localhost:5173
```

### 4. Admin Credentials & Access
When seeded from the default `.env` / `.env.example` (or booted in production with the same environment variables), use these administrator credentials to sign in and access **Admin Console** and **Verify Tickets**:

| Role | Email / ID | Password | Notes |
| :--- | :--- | :--- | :--- |
| **Admin** (`ADMIN_NAME`: `PassHarbor Admin`) | `admin@passharbor.com` | `Admin@PassHarbor2027!` | Configured via `ADMIN_EMAIL` & `ADMIN_PASSWORD` in `.env` |
| **Standard User** | *(Register any email on `/register`)* | *(Your chosen password)* | Self-service signup via UI or `POST /api/auth/register` |

- **Creating Additional Admins**: Sign in with the admin account above and open **Admin Console -> Administrators** in the UI (or call `POST /api/auth/admins`), or run `npm --prefix backend run create-admin` locally.

---

## API Reference & Error Envelope

When the backend is running locally, interactive API documentation is generated directly from live Express routes and served at:

- **Swagger UI**: [http://localhost:4000/api/docs](http://localhost:4000/api/docs)
- **OpenAPI 3.0.3 JSON Spec**: [http://localhost:4000/api/docs.json](http://localhost:4000/api/docs.json)

### Endpoints Summary
| Area | Method & Path | Access | Notes |
| :--- | :--- | :--- | :--- |
| Health | `GET /api/health` | Public | Verifies SQLite reachability (`{ "status": "ok", "database": "ok" }`) |
| Docs | `GET /api/docs`, `GET /api/docs.json` | Public | Swagger UI & live OpenAPI 3.0.3 spec |
| Auth | `POST /api/auth/register`, `POST /api/auth/login` | Public (rate-limited) | Login protected by `LoginThrottle` lockout |
| Auth | `GET /api/auth/me` | Authenticated | Returns current user profile |
| Auth | `POST /api/auth/admins` | Admin | Provision additional administrator credentials |
| Events | `GET /api/events`, `GET /api/events/search`, `GET /api/events/:id` | Authenticated | Returns `price`, `originalPrice`, `discountPercent`, `urgency`, `startsInLabel`, `address`, `latitude`, `longitude`, & `performers[]`; `?name=` matches event or performer names |
| Events | `GET /api/events/:id/price-history` | Admin | Audit log of price changes ordered newest first |
| Events | `POST /api/events`, `PUT /api/events/:id`, `DELETE /api/events/:id` | Admin | Enforces normalized `eventCode`, performer & coordinate rules, `markAsDiscount` + atomic `price_history` |
| Bookings | `POST /api/events/:id/book` | Authenticated | Atomic reservation (`expectedPrice` guard -> `409 PRICE_CHANGED`) |
| Bookings | `POST /api/events/:id/add-seats` | Admin | Atomic seat inventory increment |
| Bookings | `GET /api/bookings/me`, `GET /api/bookings/:id`, `POST /api/bookings/:id/cancel` | Authenticated (Owner) | Full ticket data & pre-start owner-only cancellation (rejects checked-in tickets) |
| Tickets | `GET /api/tickets/:code`, `POST /api/tickets/:code/check-in` | Admin (rate-limited) | Verify ticket state (`VALID`, `CANCELLED`, `ALREADY_CHECKED_IN`) and atomically check in once |

All error responses follow a uniform machine-readable envelope:
```json
{
  "error": {
    "code": "INSUFFICIENT_SEATS",
    "message": "Only 2 seat(s) available for this event",
    "details": { "eventId": "...", "requested": 5, "available": 2 }
  }
}
```

---

## Test Report

Run the full verification suite from the repository root:
```bash
npm run lint
npm run typecheck
npm --prefix backend run test:coverage
npm --prefix frontend run test:coverage
npm run build
npm run test:e2e
```

### Suite Summary (Verified After Commit `bef1783`)
- **Lint & Typecheck**: `npm run lint` (`0` errors) and `npm run typecheck` (`0` errors) across both `backend` and `frontend`.
- **Production Builds**: `npm run build` (`tsc` + `tsc -b && vite build`) succeeded with exit code `0`.
- **Backend Suite (`vitest run --coverage`)**: **10 test files passed (84 / 84 tests passing)**:
  - `tests/auth.test.ts` — 12 passed
  - `tests/events.test.ts` — 19 passed
  - `tests/bookings.test.ts` — 15 passed (includes 30-way concurrent oversell & 10-way parallel cancel tests)
  - `tests/eventDetailsAndHosting.test.ts` — 9 passed (performers, coordinates/bounds, cascade delete, `/api/health`, `createAdminAccount`)
  - `tests/pricingAndUrgency.test.ts` — 7 passed (discounts, `price_history`, `expectedPrice` guard, urgency thresholds)
  - `tests/database.test.ts` — 7 passed (raw SQL constraint bypass proofs)
  - `tests/ticketCodesAndCheckIn.test.ts` — 5 passed (`EVT-XXXX-XXXX` crypto generation, collision retry, migration backfill, verify/check-in)
  - `tests/security.test.ts` — 4 passed (Helmet, strict CORS, rate limiting, brute-force lockout)
  - `tests/timeBoundaries.test.ts` — 3 passed (UTC normalization + injectable clock boundaries)
  - `tests/openapi.test.ts` — 3 passed (Swagger UI, OpenAPI 3.0.3, router-vs-spec drift test)
- **Frontend Suite (`vitest run --coverage`)**: **17 test files passed (64 / 64 tests passing, 0 `axe-core` violations)**:
  - `tests/DesignPolish.test.tsx` — 8 passed
  - `tests/AuthPage.test.tsx` — 6 passed
  - `tests/PricingAndUrgency.test.tsx` — 6 passed
  - `tests/AdminPanel.test.tsx` — 5 passed
  - `tests/MicroInteractionsA11y.test.tsx` — 5 passed (dual-theme light/dark `axe-core` AA audit + focus traps)
  - `tests/EventDetailPage.test.tsx` — 4 passed
  - `tests/MarketplaceDiscovery.test.tsx` — 4 passed
  - `tests/TicketAndVerify.test.tsx` — 4 passed
  - `tests/EventDetailsAndMap.test.tsx` — 3 passed
  - `tests/EventsDashboard.test.tsx` — 3 passed
  - `tests/EventsResultsPage.test.tsx` — 3 passed
  - `tests/HeroSearch.test.tsx` — 3 passed
  - `tests/ThemeAndNavbar.test.tsx` — 3 passed
  - `tests/MobileResponsive.test.tsx` — 2 passed
  - `tests/MyBookingsPage.test.tsx` — 2 passed
  - `tests/apiClient.test.ts` — 2 passed
  - `tests/AppFlow.test.tsx` — 1 passed
- **Playwright End-to-End (`npm run test:e2e`)**: **1 / 1 full-lifecycle E2E test passed** (`e2e/booking-flow.spec.ts`) against real Express + fresh temporary SQLite file.

### Backend Coverage Per Area (`v8`)

| File / Module | % Stmts | % Branch | % Funcs | % Lines | Notes / Uncovered Lines |
| :--- | ---: | ---: | ---: | ---: | :--- |
| **All files** | **95.54** | **87.69** | **97.04** | **95.54** | |
| `src/app.ts` | 92.72 | 100 | 80 | 92.72 | `100–107` (listen/fallback handler) |
| `src/container.ts` | 100 | 100 | 100 | 100 | — |
| `src/config/env.ts` | 92.59 | 45 | 100 | 92.59 | `33–34` |
| `src/config/urgency.ts` | 100 | 100 | 100 | 100 | — |
| `src/controllers/` (all 4 files) | 97.23 | 90 | 100 | 97.23 | `auth` `100%`, `booking` `98.23%`, `event` `97.33%`, `controllerUtils` `75%` |
| `src/db/database.ts` | 100 | 100 | 75 | 100 | — |
| `src/db/migrations.ts` | 98.18 | 94.11 | 100 | 98.18 | `203–204` |
| `src/db/createAdmin.ts` | 58.33 | 33.33 | 50 | 58.33 | CLI entrypoint branches |
| `src/errors/AppError.ts` | 100 | 100 | 100 | 100 | — |
| `src/middleware/auth.middleware.ts` | 84.44 | 76.92 | 100 | 84.44 | `17, 33–35, 55–57` |
| `src/middleware/error.middleware.ts` | 51.42 | 33.33 | 100 | 51.42 | `22–39` |
| `src/openapi/` (`routeIntrospector`, `spec`) | 99.69 | 67.64 | 100 | 99.69 | `spec` `100%` stmts, `routeIntrospector` `96.92%` |
| `src/ports/index.ts` | 0 | 0 | 0 | 0 | *(TypeScript interfaces only)* |
| `src/repositories/` (all 3 repos) | 98.58 | 93 | 100 | 98.58 | `booking` `96.81%`, `event` `100%`, `user` `100%` |
| `src/routes/*.ts` (all 4 routers) | 100 | 100 | 100 | 100 | — |
| `src/services/` (all 5 services) | 98.48 | 92.39 | 94.59 | 98.48 | `auth`, `loginThrottle`, `securityProviders` `100%`; `event` `98.9%`; `booking` `94.73%` |
| `src/types/index.ts` | 100 | 100 | 100 | 100 | — |
| `src/utils/` (`ticketCode`, `validation`) | 94.04 | 82.85 | 100 | 94.04 | `ticketCode` `100%`, `validation` `92.95%` |
| `src/validation/schemas.ts` | 87.91 | 88.41 | 100 | 87.91 | Defensive union/edge branches |

### Uncovered Branch Analysis (Services & Controllers)
- Default `clock = () => new Date()` arrow fallbacks in services: `container.ts` always supplies `clock`, so default constructor arrows only serve direct standalone instantiations.
- `src/controllers/booking.controller.ts` (`lines 57–58`) & `src/controllers/event.controller.ts` (`lines 52–53`): `catch (err) { next(err); }` forwarders are only reachable if the underlying SQLite connection fails mid-query.
- `src/controllers/controllerUtils.ts` (`lines 7–8, 15`): `!req.user` guard is unreachable behind `authenticate` middleware (which throws `401` first), and the non-object fallback in `toBodyRecord` is unreachable when `express.json()` parses valid JSON objects or rejects malformed JSON.

### Frontend Coverage Per Area (`v8`)

| File / Module | % Stmts | % Branch | % Funcs | % Lines |
| :--- | ---: | ---: | ---: | ---: |
| **All files** | **87.85** | **80.43** | **74.29** | **87.85** |
| `src/App.tsx` | 65.97 | 67.53 | 40.62 | 65.97 |
| `src/api/client.ts` | 70.40 | 52.63 | 68.18 | 70.40 |
| `src/components/` (25 components combined) | 92.00 | 86.21 | 79.50 | 92.00 |
| — Core UI (`Navbar`, `EventCard`, `EventDetailPage`, `MyBookingsPage`, `EventsDashboard`, `AuthPage`) | 95.30–100 | 86.81–100 | — | 95.30–100 |
| — Feature UI (`PriceTag`, `UrgencyBadge`, `AnimatedPrice`, `CategoryTiles`, `TrustStrip`, `FilterSidebar`, `PassHarborLogo`) | 97.61–100 | 88.88–100 | — | 97.61–100 |
| — Admin & Tickets (`AdminPanel`, `VerifyTicketsPage`, `TicketViewPage`, `BookingModal`, `ConfirmDialog`) | 78.51–93.67 | 66.66–83.87 | — | 78.51–93.67 |
| `src/hooks/` (`useFocusTrap`, `useTheme`) | 88.57 | 66.66 | 100 | 88.57 |
| `src/utils/` (`format`, `searchQuery`, `authRedirect`, `nominatim`) | 84.72 | 67.39 | 75 | 84.72 |

---

## Application Screenshots

Captured automatically during [`e2e/booking-flow.spec.ts`](e2e/booking-flow.spec.ts) against the live running Express + SQLite backend:

### 1. Login & Registration (`AuthPage`)
![Login and Registration Page](docs/screenshots/01-auth-login.png)

### 2. Upcoming Events Dashboard & Search
![Upcoming Events Dashboard](docs/screenshots/02-events-dashboard.png)

### 3. Booking Modal with Ticket Stepper & Live Total Price
![Booking Modal](docs/screenshots/03-booking-modal.png)

### 4. My Bookings & Cancellation Confirmation
![My Bookings Page](docs/screenshots/04-my-bookings.png)

### 5. Admin Console
![Admin Console](docs/screenshots/05-admin-console.png)

---

## Deployment

- **Hosting Guide**: See [`DEPLOYMENT.md`](DEPLOYMENT.md) for Railway (backend + persistent SQLite volume) and Vercel (`frontend/` + `VITE_API_URL`) setup, `create-admin` execution, backup commands, and Postgres migration path.
- **CI Verification**: Automated linting, type-checking, backend/frontend coverage tests, and builds run via `.github/workflows/ci.yml`.

---

## My AI Usage

### AI Tools Used
- **Antigravity (powered by Gemini)**: Used as an interactive pair-programming, test-authoring, architectural review, UI/accessibility audit, and verification partner across every phase of the project.

### How AI Was Used
1. **Strict TDD Vertical Slicing**: Planned and implemented backend and frontend features in Red -> Green -> Refactor increments under repository rules (`GEMINI.md`): auth, event CRUD/search, transactional booking/cancellation, concurrency stress tests, SQLite constraint migrations, UTC clock boundary tests, standardized error codes, pagination/sorting, security hardening, and OpenAPI introspection.
2. **Assessor & Architectural Audits**: Performed adversarial requirement audits (finding missing concurrency locking, missing SQLite `CHECK` constraints, naive datetime timezone bugs, and SOLID coupling across services/repositories) and resolved them incrementally (`container.ts`, `ports/index.ts`, `validation/schemas.ts`, `controllerUtils.ts`).
3. **Live Browser Design & Accessibility Iteration**: Ran live responsive browser inspections (`360px`, `768px`, `1280px`) and `axe-core` audits to identify and fix mobile navbar wrapping, heading-order violations, focus trapping, and AA color contrast, followed by a real-backend Playwright E2E suite.

### Reflection on AI Impact
AI dramatically accelerated boilerplate scaffolding, exhaustive edge-case test generation (e.g., 30-way parallel oversell tests, raw SQLite bypass tests, router-to-OpenAPI drift detection), and multi-file SOLID refactoring. Pairing AI with strict TDD (`GEMINI.md`) and mandatory command verification caught real defects—including `express-rate-limit` / `auth` middleware edge cases, mobile viewport overflow, calendar validation gaps, and strict TypeScript/ESLint errors—ensuring every behavior remained grounded in passing tests rather than assumptions.

*(Raw, unedited AI session transcript is preserved in [`prompts/antigravity-session-transcript.jsonl`](prompts/antigravity-session-transcript.jsonl).)*
