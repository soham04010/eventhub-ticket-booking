# EventPulse — Event Ticket Booking System

[![CI](https://github.com/OWNER/REPO/actions/workflows/ci.yml/badge.svg)](https://github.com/OWNER/REPO/actions/workflows/ci.yml)

A full-stack Event Ticket Booking System built using **Test-Driven Development (TDD)** with a strict **Red-Green-Refactor** workflow. The application provides JWT-authenticated event discovery, multi-criteria event search with pagination and sorting, atomic SQLite ticket booking with concurrency protection, owner-only booking cancellation, an Admin Console for managing events and seat inventory, and auto-generated OpenAPI 3 documentation.

*(Replace `OWNER/REPO` in the CI badge URL above with your GitHub `<username>/<repo>` when publishing.)*

---

## Tech Stack

### Backend
- **Runtime & Framework**: Node.js, TypeScript, Express
- **Database**: Persistent file-backed SQLite (`better-sqlite3`, WAL mode, `busy_timeout = 5000`, foreign keys enforced, versioned `schema_migrations`)
- **Authentication & Security**: JWT (`jsonwebtoken`), `bcryptjs`, `helmet`, strict `CORS_ORIGIN` allowlist, `express-rate-limit` on `/api/auth`, clock-driven login brute-force lockout
- **API Spec & Docs**: OpenAPI 3.0.3 generated from live Express router introspection + Swagger UI at `/api/docs`
- **Testing & Quality**: Vitest, Supertest, `@vitest/coverage-v8`, ESLint

### Frontend
- **Framework**: React 19, TypeScript, Vite
- **Styling & Accessibility**: Tailwind CSS v4, Lucide React, keyboard focus trapping, semantic landmarks, `prefers-reduced-motion`, WCAG AA contrast
- **Testing & E2E**: Vitest, React Testing Library, `axe-core`, `@vitest/coverage-v8`, Playwright

---

## Architecture & Business Rules

- `src/routes/` — Express route definitions and auth/admin middleware binding
- `src/controllers/` — HTTP request/response handling
- `src/services/` — Input validation, UTC ISO-8601 datetime normalization, injectable `Clock`, brute-force lockout, and business orchestration
- `src/repositories/` — SQLite queries and `BEGIN IMMEDIATE` atomic transactions with conditional `UPDATE` predicates
- `src/db/migrations.ts` — Idempotent schema migrations (`CHECK` constraints, case-insensitive normalized `event_code` unique index, search indexes)
- `src/openapi/` — Live router introspection and OpenAPI 3.0.3 spec generation

### Enforced Business Rules
1. **Unique Event Code**: Enforced case-insensitively and ignoring surrounding whitespace in both service validation and SQLite (`idx_events_event_code_normalized`), returning `409 EVENT_CODE_TAKEN`.
2. **Ticket Count Validation**: Ticket quantities must be whole numbers `>= 1` and cannot exceed `seatsAvailable`. Invalid requests return `400 VALIDATION_ERROR` or `400 INSUFFICIENT_SEATS` without changing seat inventory.
3. **No Past Events**: All datetimes normalize to UTC ISO-8601; events whose start time has arrived (`dateTime <= now`) cannot be booked or cancelled (`400 EVENT_ALREADY_STARTED`).
4. **Immutable Booking Pricing**: Bookings record `userId`, `eventId`, `tickets`, `totalPrice` locked at booking time, `bookedAt`, and `status` (`confirmed` or `cancelled`).
5. **Owner-Only Cancellation Before Start**: Only the booking owner can cancel (`403 BOOKING_FORBIDDEN`), only before the event starts (`400 EVENT_ALREADY_STARTED`), and never twice (`400 BOOKING_ALREADY_CANCELLED`). Parallel cancels serialize in `BEGIN IMMEDIATE` using `WHERE status = 'confirmed'` so seats are restored at most once.

---

## API Documentation & Error Envelope

Interactive Swagger UI is served at **`GET /api/docs`** and the live OpenAPI 3.0.3 JSON spec at **`GET /api/docs.json`**.

All API errors return a consistent envelope:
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

## Getting Started (Local Setup)

### Prerequisites
- **Node.js** v20+ (verified on v24.11.1)
- **npm** v10+

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Configure Environment (Optional)
Copy `backend/.env.example` to `backend/.env`:
```env
PORT=4000
JWT_SECRET=replace-with-a-strong-random-secret
DATABASE_PATH=./data/event_booking.db
CORS_ORIGIN=http://localhost:5173
AUTH_RATE_LIMIT_WINDOW_MS=900000
AUTH_RATE_LIMIT_MAX=100
MAX_LOGIN_ATTEMPTS=5
LOGIN_LOCKOUT_MS=900000
```

### 3. Seed & Run Backend + Frontend
```bash
npm run seed          # Optional: seeds sample admin/user & upcoming events
npm run dev:backend   # Terminal 1 -> http://localhost:4000 (Swagger UI at /api/docs)
npm run dev:frontend  # Terminal 2 -> http://localhost:5173
```

---

## Application Screenshots (Captured via Playwright E2E)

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

## Test Report

Run all checks from the repository root:
```bash
npm run lint
npm run typecheck
npm --prefix backend run test:coverage
npm --prefix frontend run test:coverage
npm run build
npm run test:e2e
```

### Suite Summary
- **Backend Integration & Unit Suite (`vitest run --coverage`)**: **7 test files passed (58 / 58 tests passing)**
  - `tests/auth.test.ts` — 10 passed
  - `tests/events.test.ts` — 18 passed
  - `tests/bookings.test.ts` — 15 passed (includes 30-way concurrent oversell & 10-way parallel cancel tests)
  - `tests/database.test.ts` — 5 passed (raw SQL constraint bypass proofs)
  - `tests/timeBoundaries.test.ts` — 3 passed (UTC normalization + injectable clock boundaries)
  - `tests/security.test.ts` — 4 passed (Helmet, strict CORS, rate limiting, brute-force lockout)
  - `tests/openapi.test.ts` — 3 passed (Swagger UI, OpenAPI 3.0.3, router-vs-spec drift test)
- **Frontend Component & Accessibility Suite (`vitest run --coverage`)**: **6 test files passed (11 / 11 tests passing, 0 `axe-core` violations)**
  - `tests/apiClient.test.ts` — 2 passed
  - `tests/AuthPage.test.tsx` — 2 passed
  - `tests/EventsDashboard.test.tsx` — 3 passed
  - `tests/MyBookingsPage.test.tsx` — 2 passed
  - `tests/AdminPanel.test.tsx` — 1 passed
  - `tests/AppFlow.test.tsx` — 1 passed
- **Playwright End-to-End Suite (`npm run test:e2e`)**: **1 / 1 full-lifecycle E2E test passed** against real Express + fresh temporary SQLite file.

### Backend Coverage Per File (`v8`)

| File | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s |
| :--- | ---: | ---: | ---: | ---: | :--- |
| **All files** | **96.79** | **90.05** | **96.33** | **96.79** | |
| `src/app.ts` | 100 | 100 | 100 | 100 | — |
| `src/config/env.ts` | 0 | 0 | 0 | 0 | 1–30 |
| `src/controllers/auth.controller.ts` | 100 | 83.33 | 100 | 100 | 14, 27 |
| `src/controllers/booking.controller.ts` | 96.72 | 90 | 100 | 96.72 | 50–51 |
| `src/controllers/event.controller.ts` | 100 | 87.5 | 100 | 100 | 40, 49 |
| `src/db/database.ts` | 90.9 | 85.71 | 100 | 90.9 | 17–18 |
| `src/db/migrations.ts` | 100 | 100 | 100 | 100 | — |
| `src/errors/AppError.ts` | 100 | 100 | 100 | 100 | — |
| `src/middleware/auth.middleware.ts` | 85.71 | 83.33 | 100 | 85.71 | 27–29, 50–52 |
| `src/middleware/error.middleware.ts` | 51.42 | 33.33 | 100 | 51.42 | 22–39 |
| `src/openapi/routeIntrospector.ts` | 96.92 | 66.66 | 100 | 96.92 | 97–98 |
| `src/openapi/spec.ts` | 100 | 75 | 100 | 100 | 310 |
| `src/repositories/booking.repository.ts` | 97.64 | 95.45 | 100 | 97.64 | 197–200 |
| `src/repositories/event.repository.ts` | 100 | 96.29 | 100 | 100 | 150 |
| `src/repositories/user.repository.ts` | 100 | 100 | 100 | 100 | — |
| `src/routes/*.ts` | 100 | 100 | 100 | 100 | — |
| `src/services/auth.service.ts` | 100 | 94.28 | 87.5 | 100 | 55, 90 |
| `src/services/booking.service.ts` | 100 | 100 | 83.33 | 100 | — |
| `src/services/event.service.ts` | 98.64 | 96.62 | 92.3 | 98.64 | 176, 180, 192 |
| `src/utils/validation.ts` | 92.95 | 81.25 | 100 | 92.95 | 55–56, 61–62, 81 |

### Uncovered Branch Analysis (Services & Controllers)
- `auth.service.ts` (lines 55, 90) & default `clock = () => new Date()` arrow branches in `AuthService` / `BookingService` / `EventService`: `app.ts` always injects `clock`, so default constructor arrows are only fallbacks for direct instantiation; lines 55 and 90 are non-string fallbacks when `input.password` / `input.email` is non-string in `register`/`login`.
- `event.service.ts` (line 158 `conflict.id !== id`): `conflict.id === id` is unreachable because line 156 already verified `eventCode.toLowerCase() !== existing.eventCode.toLowerCase()` and `event_code` is unique per row; lines 176, 180, 192 are partial `PUT` field fallbacks when `venue`, `category`, or `seatsAvailable` is passed individually.
- `auth.controller.ts` (lines 14, 27) & `event.controller.ts` (lines 40, 49): `req.body ?? {}` nullish fallbacks are unreachable on normal `express.json()` requests because middleware initializes `req.body` or rejects malformed JSON before reaching the controller.
- `booking.controller.ts` (lines 50–51): `catch (err) { next(err); }` in `myBookings` is a defensive error forwarder unreachable in normal SQLite operation unless the database connection itself is closed or corrupted.

### Frontend Coverage Per File (`v8`)

| File | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s |
| :--- | ---: | ---: | ---: | ---: | :--- |
| **All files** | **86.6** | **75.49** | **68.04** | **86.6** | |
| `src/App.tsx` | 58.62 | 55.88 | 15.38 | 58.62 | 50, 286, 327–333 |
| `src/api/client.ts` | 68.94 | 56.41 | 68.75 | 68.94 | 96–201, 204–212 |
| `src/components/AdminPanel.tsx` | 94.46 | 84.84 | 78.94 | 94.46 | 351–354, 362–367 |
| `src/components/AuthPage.tsx` | 94.38 | 86.95 | 85.71 | 94.38 | 37–39, 83–85, 210 |
| `src/components/BookingModal.tsx` | 91.42 | 57.14 | 66.66 | 91.42 | 39–41, 48, 86–91 |
| `src/components/ConfirmDialog.tsx` | 97.18 | 66.66 | 100 | 97.18 | 47, 84 |
| `src/components/EventCard.tsx` | 100 | 100 | 100 | 100 | — |
| `src/components/EventFilters.tsx` | 93.95 | 100 | 40 | 93.95 | 33–41 |
| `src/components/EventsDashboard.tsx` | 100 | 100 | 100 | 100 | — |
| `src/components/MyBookingsPage.tsx` | 100 | 95.83 | 100 | 100 | 24 |
| `src/components/Navbar.tsx` | 89.74 | 83.33 | 66.66 | 89.74 | 90–98 |
| `src/hooks/useFocusTrap.ts` | 84.61 | 60 | 100 | 84.61 | 35–38, 48–51 |
| `src/utils/format.ts` | 92.85 | 61.53 | 100 | 92.85 | 39, 41, 45 |

---

## My AI Usage

### AI Tools Used
- **Antigravity (powered by Gemini)**: Used as an interactive pair-programming, testing, design-audit, and verification assistant across the full development lifecycle.

### How AI Was Used
1. **Architecture & Strict TDD**: Planned vertical Red-Green-Refactor slices (`backend` auth, events, bookings, concurrency, DB migrations, UTC clock boundaries, standardized error envelope, pagination/sorting, security hardening, OpenAPI introspection, and `frontend` components + Playwright E2E).
2. **Test-First Generation & Audits**: Authored Supertest integration suites, SQLite constraint-bypass tests, Vitest + React Testing Library + `axe-core` accessibility audits, and Playwright browser E2E scenarios against a real backend + temporary SQLite file.
3. **Design & Accessibility Iteration**: Audited live browser views at `360px`, `768px`, and `1280px`, identified horizontal overflow, AA contrast gaps, and heading-order violations, and iterated through verified fixes.

### Reflection on AI Impact
Enforcing strict TDD (`GEMINI.md`) prevented AI-generated shortcuts from drifting away from business rules and caught real defects early (such as naive ISO timestamp timezone drift, `heading-order` accessibility issues, `360px` navbar clipping, and ESLint `prefer-const` violations). Every generated claim and test metric was verified directly against live tool execution.

*(Raw unedited AI session transcript is preserved in [`prompts/`](prompts/).)*
