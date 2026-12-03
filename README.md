# ServiceHub: service booking and order management

A full-stack service booking system. Customers browse services, book a time slot, and manage their bookings. Admins manage the service catalog and move bookings through their lifecycle.

**Live demo:** https://service-booking-self.vercel.app (API docs: https://service-booking-self.vercel.app/api/docs). Sign in with the [demo credentials](#demo-credentials).

**Stack:**
- **Backend:** Python 3.12 · FastAPI · SQLAlchemy 2.0 · Alembic · Pydantic v2 · PostgreSQL 17
- **Frontend:** React 19 · TypeScript · Vite · Tailwind CSS v4 · TanStack Query · React Hook Form + Zod
- **Infrastructure:** Docker Compose locally; Vercel (frontend + FastAPI as one project) and Neon Postgres in production

| | |
|---|---|
| ![Services](docs/screenshots/services.jpg) | ![Admin dashboard](docs/screenshots/admin-dashboard.jpg) |
| ![Booking detail](docs/screenshots/admin-booking-detail.jpg) | ![Admin services](docs/screenshots/admin-services.jpg) |

## Quick start (Docker)

```bash
cp .env.example .env    # then set JWT_SECRET to a long random string
docker compose up --build
```

| URL | |
|---|---|
| http://localhost:8080 | Web app |
| http://localhost:8080/api/docs | Swagger UI (also at http://localhost:8000/api/docs) |

On startup the backend applies migrations and seeds demo data. The seed is idempotent.

### Demo credentials

| Role | Email | Password |
|---|---|---|
| Admin | `admin@example.com` | `Admin@12345` |
| Customer | `customer@example.com` | `Customer@12345` |

You can also register a new customer account from the sign-up page.

## Local development

Requirements: Docker, Python 3.12 with [uv](https://docs.astral.sh/uv/), and Node 22+.

```bash
cp .env.example .env
docker compose up -d db                 # PostgreSQL on localhost:5434 (also creates booking_test)

cd backend
uv sync
uv run alembic upgrade head
uv run python -m scripts.seed
uv run uvicorn app.main:app --reload    # http://localhost:8000/api/docs

cd ../frontend
npm install
npm run dev                             # http://localhost:5173 (proxies /api to :8000)
```

### Tests and checks

```bash
cd backend
uv run pytest           # 84 tests against the booking_test Postgres database
uv run ruff check .

cd frontend
npm run build           # type-check + production build
npm run lint
```

## Features

**Authentication and authorization**
- Registration and login with Argon2id password hashing.
- A short-lived JWT access token, kept in memory on the client.
- A rotating refresh token in an httpOnly cookie, with reuse detection and logout revocation.
- Role-based access control (Customer and Admin) on every endpoint and every frontend route.

**Services**
- Admins can create, update, and delete services, and manage pricing and availability. Deleting a service that has bookings deactivates it instead.
- Anyone can browse, search, filter by category and price, sort, and paginate. Filters are kept in the URL.

**Bookings**
- Customers book a date and time with contact details and notes, see their booking history, and cancel eligible bookings. A booking can be cancelled while PENDING or CONFIRMED, up to 2 hours before the slot.
- Admins can see every booking, filter by status and date, view details with the full status history, and update the status.
- A strict state machine controls status changes: PENDING → CONFIRMED → IN_PROGRESS → COMPLETED, and PENDING/CONFIRMED → CANCELLED. Terminal states can't be reopened.
- No double booking: a Postgres exclusion constraint rejects overlapping active bookings for the same service, even under concurrent requests.
- Each booking stores the price at the time of booking, and every status change is recorded in an audit history.

**Quality**
- One error format for every API error.
- Request-ID logging.
- Pagination, filtering, and sorting on all lists.
- No N+1 queries.
- Configuration from environment variables.
- Loading, error, and empty states on every page, client-side and server-side form validation, and responsive layouts.

**Bonus**
- Refresh tokens with rotation.
- Background-task booking notifications (logged emails).
- Automated pytest suite, including a concurrency test.

## Documentation

- [Architecture and technical decisions](docs/architecture.md): layers, auth flow, state machine, concurrency, error handling, performance, Redis caching, and scaling.
- [Database design and ER diagram](docs/database.md)
- [API reference](docs/api.md). The full interactive docs are in Swagger.
- [`.env.example`](.env.example): every configuration variable.

## Project structure

```
backend/
  app/
    api/            routes (thin), dependencies, serializers
    core/           config, security, logging, exceptions
    db/             declarative base, session
    models/         SQLAlchemy models
    schemas/        Pydantic request/response models
    services/       business logic (booking_rules.py = state machine)
    notifications/  background notifications
  alembic/          migrations
  scripts/seed.py   demo data
  tests/            pytest suite
frontend/
  src/
    api/            axios client (auth refresh), endpoints, types
    components/     UI kit and layouts
    features/       auth, services, bookings (feature components)
    pages/          route pages (admin pages are code-split)
    routes/         router and role guards
docs/               architecture, database, API docs, screenshots
```
