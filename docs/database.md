# Database design

PostgreSQL 17, managed with SQLAlchemy 2.0 models (`backend/app/models`) and Alembic migrations (`backend/alembic/versions`). The schema is only ever changed through migrations.

## ER diagram

```mermaid
erDiagram
    users ||--o{ bookings : "places"
    services ||--o{ bookings : "is booked as"
    bookings ||--o{ booking_status_history : "has"
    users ||--o{ booking_status_history : "changed by"
    users ||--o{ refresh_tokens : "owns"

    users {
        int id PK
        varchar email UK "lower-cased"
        varchar full_name
        varchar hashed_password "Argon2id"
        user_role role "CUSTOMER | ADMIN"
        bool is_active
        timestamptz created_at
        timestamptz updated_at
    }
    services {
        int id PK
        varchar name UK
        text description
        varchar category
        numeric price "CHECK >= 0"
        int duration_minutes "CHECK > 0"
        bool is_active
        timestamptz created_at
        timestamptz updated_at
    }
    bookings {
        int id PK
        int user_id FK "ON DELETE RESTRICT"
        int service_id FK "ON DELETE RESTRICT"
        timestamptz scheduled_at
        timestamptz ends_at "CHECK > scheduled_at"
        booking_status status
        numeric price_snapshot
        varchar contact_phone
        varchar address
        text notes
        timestamptz cancelled_at
        varchar cancellation_reason
        timestamptz created_at
        timestamptz updated_at
    }
    booking_status_history {
        int id PK
        int booking_id FK "ON DELETE CASCADE"
        booking_status from_status "NULL on creation"
        booking_status to_status
        int changed_by_id FK "ON DELETE SET NULL"
        varchar note
        timestamptz created_at
    }
    refresh_tokens {
        int id PK
        int user_id FK "ON DELETE CASCADE"
        varchar jti UK
        timestamptz expires_at
        timestamptz revoked_at
        varchar replaced_by_jti
        timestamptz created_at
    }
```

## Relationships

- **User 1 — N Booking.** A customer places many bookings. `RESTRICT` on delete means a user with booking history can't be hard-deleted; deactivate them with `is_active` instead.
- **Service 1 — N Booking.** `RESTRICT` on delete as well. The API's "delete service" hard-deletes a service only when it has no bookings. Otherwise it sets `is_active = false`, so order history stays intact.
- **Booking 1 — N BookingStatusHistory.** This is an append-only audit trail. A row is written when the booking is created and on every status change, recording who made the change and an optional note.
- **User 1 — N RefreshToken.** One row per issued refresh token. Only the token's `jti` is stored, never the token itself. This supports rotation, logout, and revoking all sessions.

## Constraints and indexes

| Object | Purpose |
|---|---|
| `uq_users_email`, `uq_services_name` | Uniqueness. Emails are normalized to lower case in the API. |
| `ck_services_price_non_negative`, `ck_services_duration_positive` | Domain validation, enforced in the database as well as in Pydantic. |
| `ck_bookings_ends_after_start` | Keeps booking time ranges valid. |
| **`ex_bookings_no_overlap`** | `EXCLUDE USING gist (service_id WITH =, tstzrange(scheduled_at, ends_at, '[)') WITH &&) WHERE status IN ('PENDING','CONFIRMED','IN_PROGRESS')`. The same service can never have two *active* bookings whose time ranges overlap. Because the database enforces it, it holds even when two requests race. Cancelled and completed bookings don't count, so a cancelled slot can be rebooked. Requires the `btree_gist` extension, which the migration creates. |
| `ix_bookings_user_scheduled` | Serves "my bookings" (filter by `user_id`, sort by date). |
| `ix_bookings_status_scheduled` | Serves admin filtering by status and date range, plus the dashboard counts. |
| `ix_services_active_category` | Serves catalog browsing (active services, by category). |
| `ix_booking_status_history_booking_id`, `ix_refresh_tokens_user_id` | Foreign-key lookups. |

## Design notes

- **`price_snapshot`** and **`ends_at`** are copied from the service when a booking is created. Later price or duration changes don't alter existing orders.
- **Enums** (`user_role`, `booking_status`) are native Postgres enums, so invalid values can't be stored.
- **Timestamps** are all `timestamptz`, stored in UTC. `created_at` and `updated_at` use server defaults, and `updated_at` changes on every update.
- **Naming convention.** A naming convention on the metadata gives every constraint a deterministic name. That keeps migrations stable and lets the error handler map a violated constraint to a friendly message.
