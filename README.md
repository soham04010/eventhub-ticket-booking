# EventPulse — Event Ticket Booking System

A full-stack Event Ticket Booking System built using **Test-Driven Development (TDD)** with a clear **Red-Green-Refactor** workflow. The application provides JWT-authenticated event discovery, multi-criteria event search, transactional ticket booking with atomic seat inventory management, booking cancellation, and an Admin Console for managing events and seat capacities.

---

## Tech Stack

### Backend
- **Runtime & Framework**: Node.js, TypeScript, Express
- **Database**: Persistent file-backed SQLite (`better-sqlite3`, WAL mode, foreign keys enforced)
- **Authentication & Security**: JWT (`jsonwebtoken`), password hashing (`bcryptjs`), role-based authorization (`USER`, `ADMIN`)
- **Testing**: Vitest, Supertest, `@vitest/coverage-v8`

### Frontend
- **Framework**: React 19, TypeScript, Vite
- **Styling**: Tailwind CSS v4, Lucide React icons
- **Testing**: Vitest, React Testing Library, `@testing-library/user-event`, jsdom

---

## Architecture & Business Rules

The backend follows a clean layered architecture adhering to SOLID principles:

- `src/routes/` — Express route definitions and auth/admin middleware binding
- `src/controllers/` — HTTP request/response handling
- `src/services/` — Input validation and business orchestration
- `src/repositories/` — SQLite queries and atomic database transactions (`BEGIN` / `COMMIT`)
- `src/errors/` — Typed HTTP domain exceptions (`BadRequestError`, `UnauthorizedError`, `ForbiddenError`, `NotFoundError`, `ConflictError`)

### Enforced Business Rules
1. **Unique Event Code**: Event codes are unique (case-insensitive); creating or updating an event with an existing event code returns `409 Conflict`.
2. **Ticket Count Validation**: Ticket quantities must be whole numbers `>= 1` and cannot exceed `seatsAvailable`. Invalid requests return `400 Bad Request` without modifying seat inventory.
3. **No Past Events**: Events whose `dateTime` has already passed cannot be booked (`400 Bad Request`).
4. **Immutable Booking Pricing**: Each booking stores `userId`, `eventId`, `tickets`, `totalPrice` (`ticketPrice * tickets` at the time of booking), `bookedAt`, and `status` (`confirmed` or `cancelled`).
5. **Owner-Only Cancellation Before Start**: Only the user who created a booking can cancel it (`403 Forbidden` otherwise), only before the event starts (`400 Bad Request` after start), and a booking cannot be cancelled twice. Cancelling returns the reserved tickets to `seatsAvailable` atomically.

---

## API Endpoints

### Authentication
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a new `USER` account and receive a JWT |
| `POST` | `/api/auth/login` | Public | Authenticate with email/password and receive a JWT |
| `GET` | `/api/auth/me` | Protected | Get the currently authenticated user profile |

### Events (Protected — Requires `Authorization: Bearer <token>`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/events` | User / Admin | List all upcoming events ordered chronologically |
| `GET` | `/api/events/search` | User / Admin | Filter by `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice` |
| `GET` | `/api/events/:id` | User / Admin | Get details for a single event |
| `POST` | `/api/events` | **Admin only** | Create a new event |
| `PUT` | `/api/events/:id` | **Admin only** | Update an event's details |
| `DELETE` | `/api/events/:id` | **Admin only** | Delete an event |

### Bookings & Seats (Protected — Requires `Authorization: Bearer <token>`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/events/:id/book` | User / Admin | Book `{ "tickets": N }` seats atomically |
| `POST` | `/api/events/:id/add-seats` | **Admin only** | Add `{ "seats": N }` to an event's available capacity |
| `GET` | `/api/bookings/me` | User / Admin | List the logged-in user's bookings with event metadata |
| `POST` | `/api/bookings/:id/cancel` | Booking Owner | Cancel a confirmed booking before event start and restore seats |

---

## Getting Started (Local Setup)

### Prerequisites
- **Node.js** v20+ (verified on v24.11.1)
- **npm** v10+

### 1. Install Dependencies
From the repository root:
```bash
npm run install:all
```

### 2. Configure Environment (Optional)
Defaults work out of the box using `./backend/data/event_booking.db`. To customize, copy `backend/.env.example` to `backend/.env`:
```env
PORT=4000
JWT_SECRET=replace-with-a-strong-random-secret
DATABASE_PATH=./data/event_booking.db
CORS_ORIGIN=http://localhost:5173
```

### 3. Seed & Run Backend
Starting the backend automatically initializes the SQLite schema and seeds sample accounts and upcoming events if the database is empty. You can also seed explicitly:
```bash
npm run seed
npm run dev:backend
```
The API runs at `http://localhost:4000`.

### 4. Run Frontend
In a second terminal:
```bash
npm run dev:frontend
```
Open `http://localhost:5173` in your browser.

### Demo Credentials (Seeded)
- **Admin Account**: `admin@eventpulse.com` / `Admin123!`
- **Standard User Account**: `alex@eventpulse.com` / `User123!`
- *(Quick autofill buttons are also available on the Login screen.)*

---

## Application Screenshots

### 1. Login & Registration (`AuthPage`)
![Login and Registration Page](docs/screenshots/01-auth-login.png)

### 2. Upcoming Events Dashboard & Multi-Criteria Search
![Upcoming Events Dashboard](docs/screenshots/02-events-dashboard.png)

### 3. My Bookings & Ticket Cancellation
![My Bookings Page](docs/screenshots/03-my-bookings.png)

### 4. Admin Console (Create, Edit, Delete Events & Add Seats)
![Admin Console](docs/screenshots/04-admin-console.png)

---

## Test Report

Run all backend and frontend tests from the project root:
```bash
npm test
```

Or run backend coverage specifically:
```bash
npm --prefix backend run test:coverage
```

### Latest Verified Results
- **Backend Integration Suite (`vitest run --coverage`)**:
  - **3 test files passed (34 / 34 tests passing)**:
    - `tests/auth.test.ts` — 9 passed
    - `tests/events.test.ts` — 12 passed
    - `tests/bookings.test.ts` — 13 passed
  - **Coverage (`v8`)**:
    - Statements: **93.82%**
    - Branches: **85.08%**
    - Functions: **98.87%**
    - Lines: **93.82%**
    - Core Services & Repositories: `booking.service.ts` (100%), `booking.repository.ts` (98.38%), `event.repository.ts` (97.29%), `auth.service.ts` (97.18%)
- **Frontend Component Suite (`vitest run`)**:
  - **4 test files passed (7 / 7 tests passing)**:
    - `tests/AuthPage.test.tsx` — 2 passed
    - `tests/EventsDashboard.test.tsx` — 3 passed
    - `tests/MyBookingsPage.test.tsx` — 1 passed
    - `tests/AdminPanel.test.tsx` — 1 passed
- **Production Builds**:
  - `backend` (`tsc`): Passed with 0 errors
  - `frontend` (`tsc -b && vite build`): Passed with 0 errors

---

## My AI Usage

### AI Tools Used
- **Antigravity (powered by Gemini)**: Used as an interactive pair-programming and workflow assistant across the full development lifecycle.

### How AI Was Used
1. **Architecture & TDD Planning**: Used Antigravity to structure the layered Express + SQLite backend (`routes -> controllers -> services -> repositories`) and plan vertical Red-Green-Refactor slices across Auth, Events, Bookings, and Frontend components.
2. **Test-First Generation (RED Phase)**: Generated comprehensive Supertest integration tests (`auth.test.ts`, `events.test.ts`, `bookings.test.ts`) and React Testing Library component tests (`AuthPage.test.tsx`, `EventsDashboard.test.tsx`, `MyBookingsPage.test.tsx`, `AdminPanel.test.tsx`) before writing implementation code.
3. **Implementation & Refactoring (GREEN / REFACTOR)**: Accelerated implementation of atomic SQLite transactions in `BookingRepository`, centralized input validation helpers, Express v5 parameter typing fixes caught by `tsc`, and Tailwind CSS v4 responsive UI components.
4. **Live End-to-End Verification**: Used Antigravity's browser subagent to test the running full-stack application in a real browser (login, ticket booking, seat decrement verification, booking cancellation, and admin console inspection) and capture live screenshots.

### Reflection on AI Impact
Using an AI assistant in a strict TDD loop kept code quality high while significantly reducing boilerplate time. Writing failing tests before implementation prevented AI-generated shortcuts from drifting away from business rules (such as atomic seat updates, immutable booking prices, and owner-only cancellation). The main discipline required was verifying every generated edge case, reviewing SQLite transaction boundaries manually, and ensuring TypeScript strictness and live browser flows matched specifications.

*(Raw unedited AI session transcript is preserved in [`prompts/`](prompts/).)*
