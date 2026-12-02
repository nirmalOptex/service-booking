# API reference

Interactive documentation, generated from the code:

- **Swagger UI:** http://localhost:8000/api/docs (or http://localhost:8080/api/docs through the Docker frontend)
- **ReDoc:** http://localhost:8000/api/redoc
- **OpenAPI JSON:** http://localhost:8000/api/openapi.json

To call protected endpoints from Swagger, run `POST /api/v1/auth/login`, copy `access_token`, click **Authorize**, and paste it.

All endpoints are under `/api/v1`. Errors use `{"error": {"code", "message", "details"}}`. List endpoints accept `page` and `size` (maximum 100) and return `{items, total, page, size, pages}`.

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/auth/register` | Public | Create a customer account; returns an access token and sets the refresh cookie. 201 / 409 / 422 |
| POST | `/auth/login` | Public | Sign in. 200 / 401 |
| POST | `/auth/refresh` | Refresh cookie | Rotate the refresh token and get a new access token. 200 / 401 |
| POST | `/auth/logout` | Refresh cookie | Revoke the refresh token and clear the cookie. 204 |
| GET | `/auth/me` | Authenticated | Current user profile. |
| GET | `/services` | Public | Search and filter: `q`, `category`, `min_price`, `max_price`, `sort` (`name`, `-name`, `price`, `-price`, `created_at`, `-created_at`). Admins may also pass `is_active`; everyone else only sees active services. |
| GET | `/services/categories` | Public | Distinct categories. |
| GET | `/services/{id}` | Public | Service details (404 if inactive, except for admins). |
| POST | `/services` | Admin | Create a service. 201 / 409 / 422 |
| PATCH | `/services/{id}` | Admin | Partial update (details, `price`, `is_active`). |
| DELETE | `/services/{id}` | Admin | Delete; deactivates instead if the service has bookings. |
| POST | `/bookings` | Customer | Create a booking: `service_id`, `scheduled_at` (ISO-8601 with an offset), `contact_phone`, `address`, `notes`. 201 / 404 / 409 (slot taken) / 422 |
| GET | `/bookings` | Customer | Own booking history: `status`, `sort`. |
| GET | `/bookings/{id}` | Customer | Own booking (404 for other users' bookings). |
| POST | `/bookings/{id}/cancel` | Customer | Cancel (PENDING/CONFIRMED, before the cutoff). Optional body `{reason}`. 409 if not allowed. |
| GET | `/admin/bookings` | Admin | All bookings: `status`, `date_from`, `date_to`, `service_id`, `user_id`, `sort`. |
| GET | `/admin/bookings/{id}` | Admin | Booking details with status history. |
| PATCH | `/admin/bookings/{id}/status` | Admin | `{status, note}`. 409 `invalid_status_transition` if the transition isn't allowed. |
| GET | `/admin/stats` | Admin | Counts by status, upcoming bookings, completed revenue, customer and active-service totals. |
| GET | `/users` | Admin | List users: `q`, `role`. |
| GET | `/api/health` | Public | Liveness check, including the database. |

Every booking response includes `allowed_transitions` and `can_cancel`, which clients use to decide which actions to show.
