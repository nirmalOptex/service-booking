# Architecture and technical decisions

## Overview

```
┌──────────────┐   /api/*   ┌──────────────────────────────┐        ┌────────────┐
│ React SPA    │──────────▶ │ FastAPI                       │──────▶ │ PostgreSQL │
│ (nginx)      │  same      │  routes → services → models   │  SQL   │            │
└──────────────┘  origin    │  BackgroundTasks (notify)     │        └────────────┘
                            └──────────────────────────────┘
```

nginx serves the built SPA and reverse-proxies `/api` to the backend, so the browser sees a single origin. In dev, Vite's proxy does the same job. A single origin keeps the refresh-token cookie simple: it's `SameSite=Lax` and needs no CORS credentials.

## Backend layout (`backend/app`)

| Package | Responsibility |
|---|---|
| `api/v1/routes` | Thin HTTP layer: parse and validate input, call a service, shape the response. No business logic. |
| `api/deps.py` | Dependency injection for the DB session, current user, and role guards (`AdminUser`, `CustomerUser`), plus pagination. |
| `services/` | Business logic and transaction boundaries. `booking_rules.py` holds the **pure** state machine and booking rules, which are unit-tested without a database. |
| `models/` | SQLAlchemy 2.0 typed models. |
| `schemas/` | Pydantic v2 request and response models. These are the API contract, and responses never expose ORM internals such as `hashed_password`. |
| `core/` | Settings (env vars via pydantic-settings), security (JWT, Argon2), logging, exceptions. |
| `notifications/` | Booking notifications run as background tasks. |

## Authentication and authorization

- **Passwords** are hashed with Argon2id (`pwdlib`). Login returns the same error for an unknown email and a wrong password, so accounts can't be enumerated.
- **Access token:** a JWT (HS256) valid for 15 minutes. It's sent as `Authorization: Bearer …` and the frontend keeps it **in memory only**.
- **Refresh token:** a JWT valid for 7 days, stored in an **httpOnly cookie** scoped to `/api/v1/auth`, so JavaScript (and therefore XSS) can't read it. Each token's `jti` is stored in `refresh_tokens`.
  - **Rotation:** every `/auth/refresh` revokes the presented token and issues a new one.
  - **Reuse detection:** if a token that was already rotated is presented again, someone replayed a stolen token, so *all* of that user's sessions are revoked.
  - **Logout** revokes the token.
- **Token validation:** the token's `type` claim is checked, so a refresh token can't be used as an access token. Expired tokens are rejected with `401 "Token has expired."`. The user is re-loaded on every request, so deactivating a user takes effect immediately.
- **Role-based access control (RBAC):** the `require_role(...)` dependency guards routes.
  - **Admin only:** admin and user routes, plus service writes.
  - **Customer only:** booking routes.
  - **Public registration** always creates a `CUSTOMER`. Admins are provisioned by the seed script.

### How unauthorized booking changes are prevented

1. **Customers** can only reach `/bookings/*`. Every query there is scoped with `WHERE user_id = :current_user`. Someone else's booking returns **404, not 403**, so the API doesn't reveal that it exists.
2. **Only admins** can call `PATCH /admin/bookings/{id}/status`.
3. **Every change goes through the state machine,** whoever makes it. The customer cancel endpoint can only produce `CANCELLED`, and only from `PENDING`/`CONFIRMED`, and only more than `CANCELLATION_CUTOFF_HOURS` before the slot.

## Booking lifecycle

```
PENDING ──▶ CONFIRMED ──▶ IN_PROGRESS ──▶ COMPLETED
   │            │
   └────────────┴──▶ CANCELLED
```

`COMPLETED` and `CANCELLED` are terminal. Reopening one would need an explicit administrative process, which is deliberately out of scope, so the customer simply makes a new booking. The allowed transitions live in one map (`booking_rules.ALLOWED_TRANSITIONS`). The API returns `allowed_transitions` and `can_cancel` with every booking, so the UI renders only valid actions and never duplicates the rules. An invalid transition returns `409 invalid_status_transition`.

## Concurrency

- **Double booking.** The app first checks for an overlapping active booking, which gives a friendly error in the common case. The real guarantee is the Postgres **exclusion constraint** `ex_bookings_no_overlap`. If two requests pass the check at the same moment, the second `INSERT` fails and is translated to `409 Conflict`. `tests/test_bookings.py::test_concurrent_requests_cannot_double_book` races two threads to prove it.
- **Status changes.** Each transition loads the booking with `SELECT … FOR UPDATE`, then validates, updates, and writes history in one transaction. Two admins, or an admin and the customer, acting on the same booking are serialized, and the second sees the new status. For example, they can't both "cancel" or "complete" from a stale state.
- **Refresh rotation** also locks the token row, so the same refresh token can't be rotated twice concurrently. On the frontend, a single-flight promise makes sure parallel 401s (or React StrictMode's double effects) share one refresh call.

## Error handling

Every error uses one envelope:

```json
{ "error": { "code": "invalid_status_transition", "message": "Cannot change booking status from COMPLETED to PENDING.", "details": {"…": "…"} } }
```

- **Domain errors** are `AppError` subclasses (`NotFoundError` 404, `ConflictError` 409, `AuthError` 401, `ForbiddenError` 403, `BusinessRuleError` 422). They're raised in the service layer and converted by central handlers in `core/exceptions.py`.
- **Validation errors** (422) list `{field, message}` pairs. The frontend maps them onto form fields.
- **`IntegrityError`** is mapped by constraint name to a friendly 409.
- **Unhandled exceptions** are logged with a stack trace and return a generic 500. Internals never leak to the client.
- **Request IDs:** every request gets an id (in the `X-Request-ID` header and in every log line), so client reports can be matched to logs.

## Performance

- **No N+1 queries.** List endpoints load `service` and `user` with `joinedload` in the same query. Admin booking detail loads history with `selectinload`. Counting is a single `COUNT(*)` over the filtered query.
- **Indexes** match the actual access paths (see `database.md`).
- **Pagination** is enforced everywhere (`size` ≤ 100). Sort fields are whitelisted enums, so user input never reaches `ORDER BY`.
- **Frontend:** TanStack Query caching with `keepPreviousData` (no flicker while paging), debounced search, and admin pages code-split out of the customer bundle.

### Potential bottlenecks

- `ILIKE '%q%'` search can't use a btree index. At scale, add a `pg_trgm` GIN index or Postgres full-text search.
- `OFFSET` pagination slows down on deep pages. Keyset (cursor) pagination on `(scheduled_at, id)` fixes it.
- `/admin/stats` aggregates on demand. Cache it briefly, or maintain counters.
- Argon2 is deliberately CPU-heavy. Login throughput scales with the number of API workers.

## Redis caching (how it would be added)

- **Service listings** are read-heavy and change rarely.
  - **Cache-aside:** key `services:v{version}:{hash(filters)}`, TTL around 60 s.
  - **Invalidation:** service create, update, and delete `INCR services:version`, so every listing key is invalidated in O(1) without scanning keys.
  - **Categories:** the category list is cached the same way.
  - **Scope:** bookings are not cached because they are per-user and change often.
- **Rate limiting** login and register with Redis counters, which works across workers.
- **Background jobs:** move notifications from `BackgroundTasks` (in-process, lost if the process crashes) to a Redis-backed queue (ARQ, Celery, or RQ) for retries and durability.

## Scaling

- **API instances.** The API is stateless (JWT, with refresh state in the DB), so you can run N instances behind a load balancer and use several Uvicorn/Gunicorn workers per instance.
- **Database connections.** Use PgBouncer for connection pooling, and send read-heavy queries (catalog, listings) to a read replica.
- **Caching:** Redis, as described above. Serve the static SPA from a CDN.
- **Background work:** move notifications to a worker queue so request latency doesn't depend on email providers.
- **Partitioning:** partition `bookings` by month once it grows large. The exclusion constraint is per service, so it still works within each partition.

## Testing

`backend/tests` has 84 tests, run against a **real PostgreSQL** database (`booking_test`). The exclusion constraint and row locks are Postgres features, so SQLite would give false confidence. The schema is built by running the Alembic migrations (downgrade to base, then upgrade to head), so migrations are tested too.

- **Unit tests:** the full transition matrix, cancellation and scheduling rules.
- **API tests:**
  - Auth: expiry, wrong token type, tampering, rotation and reuse detection.
  - RBAC: every protected area.
  - Validation: rejected input on each endpoint.
  - Bookings: overlap rules, cross-user access, the full lifecycle with history, filters, and the error envelope.
- **Concurrency test:** races two threads for the same slot.

## Trade-offs and shortcuts

- **Notifications** are written to the log, standing in for an email provider.
- **Time slots:** a service is treated as a single resource (capacity 1). Multi-staff capacity would need a `providers` table, with the exclusion constraint applied per provider instead.
- **Concurrent refreshes across tabs:** two tabs refreshing at the exact same instant could trigger reuse detection and sign the user out. A short grace window for the replaced token would fix this.
