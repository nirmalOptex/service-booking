import threading
from datetime import UTC, datetime, timedelta

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.exceptions import ConflictError
from app.db.session import SessionLocal
from app.models import Booking, BookingStatus
from app.schemas.booking import BookingCreate
from app.services import booking_service
from tests.conftest import future, login, make_service


def booking_payload(service_id: int, when: str | None = None, **kw) -> dict:
    return {
        "service_id": service_id,
        "scheduled_at": when or future(),
        "contact_phone": "+977 9800000000",
        "address": "42 Lakeside Road",
        "notes": "Ring the bell",
        **kw,
    }


def create(client: TestClient, headers, service_id: int, **kw):
    return client.post("/api/v1/bookings", json=booking_payload(service_id, **kw), headers=headers)


def test_create_booking(client: TestClient, customer_headers, service) -> None:
    res = create(client, customer_headers, service.id)
    assert res.status_code == 201, res.text
    body = res.json()
    assert body["status"] == "PENDING"
    assert body["price_snapshot"] == "100.00"
    assert body["service"]["name"] == service.name
    assert body["can_cancel"] is True
    assert body["allowed_transitions"] == ["CONFIRMED", "CANCELLED"]


def test_price_snapshot_survives_price_change(
    client: TestClient, db: Session, customer_headers, service
) -> None:
    booking_id = create(client, customer_headers, service.id).json()["id"]
    service.price = 999
    db.commit()
    res = client.get(f"/api/v1/bookings/{booking_id}", headers=customer_headers)
    assert res.json()["price_snapshot"] == "100.00"


def test_admin_cannot_use_customer_booking_endpoints(
    client: TestClient, admin_headers, service
) -> None:
    assert create(client, admin_headers, service.id).status_code == 403


def test_booking_in_past_rejected(client: TestClient, customer_headers, service) -> None:
    past = (datetime.now(UTC) - timedelta(hours=1)).isoformat()
    res = create(client, customer_headers, service.id, when=past)
    assert res.status_code == 422
    assert res.json()["error"]["code"] == "business_rule_violation"


def test_booking_too_far_ahead_rejected(client: TestClient, customer_headers, service) -> None:
    res = create(client, customer_headers, service.id, when=future(hours=24 * 120))
    assert res.status_code == 422


def test_naive_datetime_rejected(client: TestClient, customer_headers, service) -> None:
    res = create(client, customer_headers, service.id, when="2030-01-01T10:00:00")
    assert res.status_code == 422


def test_booking_inactive_service_rejected(
    client: TestClient, db: Session, customer_headers
) -> None:
    inactive = make_service(db, "Old", is_active=False)
    assert create(client, customer_headers, inactive.id).status_code == 404


def test_double_booking_rejected(
    client: TestClient, customer_headers, other_customer, service
) -> None:
    when = future(hours=72)
    assert create(client, customer_headers, service.id, when=when).status_code == 201
    other_headers = login(client, other_customer.email)
    res = create(client, other_headers, service.id, when=when)
    assert res.status_code == 409


def test_overlapping_booking_rejected(client: TestClient, customer_headers, service) -> None:
    # service duration is 60 minutes: 10:00-11:00 overlaps with 10:30
    assert create(client, customer_headers, service.id, when=future(72, 0)).status_code == 201
    assert create(client, customer_headers, service.id, when=future(72, 30)).status_code == 409


def test_adjacent_booking_allowed(client: TestClient, customer_headers, service) -> None:
    assert create(client, customer_headers, service.id, when=future(72)).status_code == 201
    assert create(client, customer_headers, service.id, when=future(73)).status_code == 201


def test_cancelled_slot_can_be_rebooked(client: TestClient, customer_headers, service) -> None:
    when = future(hours=72)
    booking_id = create(client, customer_headers, service.id, when=when).json()["id"]
    client.post(f"/api/v1/bookings/{booking_id}/cancel", headers=customer_headers)
    assert create(client, customer_headers, service.id, when=when).status_code == 201


def test_concurrent_requests_cannot_double_book(customer, other_customer, service) -> None:
    """Two transactions race for the same slot; the exclusion constraint lets only one win."""
    when = datetime.fromisoformat(future(hours=96))
    data = BookingCreate(
        service_id=service.id,
        scheduled_at=when,
        contact_phone="9800000000",
        address="1 Main Street",
    )
    barrier = threading.Barrier(2)
    results: list[str] = []

    def attempt(user_id: int) -> None:
        with SessionLocal() as session:
            user = session.get(type(customer), user_id)
            barrier.wait()
            try:
                booking_service.create_booking(session, user, data)
                results.append("ok")
            except ConflictError:
                results.append("conflict")

    threads = [threading.Thread(target=attempt, args=(u.id,)) for u in (customer, other_customer)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert sorted(results) == ["conflict", "ok"]


def test_my_bookings_only_shows_own(
    client: TestClient, customer_headers, other_customer, service
) -> None:
    create(client, customer_headers, service.id, when=future(50))
    other_headers = login(client, other_customer.email)
    create(client, other_headers, service.id, when=future(60))

    res = client.get("/api/v1/bookings", headers=customer_headers).json()
    assert res["total"] == 1


def test_cannot_view_or_cancel_other_users_booking(
    client: TestClient, customer_headers, other_customer, service
) -> None:
    booking_id = create(client, customer_headers, service.id).json()["id"]
    other_headers = login(client, other_customer.email)
    assert client.get(f"/api/v1/bookings/{booking_id}", headers=other_headers).status_code == 404
    res = client.post(f"/api/v1/bookings/{booking_id}/cancel", headers=other_headers)
    assert res.status_code == 404


def test_customer_cancel(client: TestClient, customer_headers, service) -> None:
    booking_id = create(client, customer_headers, service.id).json()["id"]
    res = client.post(
        f"/api/v1/bookings/{booking_id}/cancel",
        json={"reason": "Changed plans"},
        headers=customer_headers,
    )
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "CANCELLED"
    assert body["cancellation_reason"] == "Changed plans"
    assert body["cancelled_at"] is not None
    # Cancelling twice is an invalid transition.
    res = client.post(f"/api/v1/bookings/{booking_id}/cancel", headers=customer_headers)
    assert res.status_code == 409


def test_cancel_inside_cutoff_rejected(
    client: TestClient, db: Session, customer_headers, service
) -> None:
    booking_id = create(client, customer_headers, service.id).json()["id"]
    booking = db.get(Booking, booking_id)
    booking.scheduled_at = datetime.now(UTC) + timedelta(minutes=30)
    booking.ends_at = booking.scheduled_at + timedelta(hours=1)
    db.commit()
    res = client.post(f"/api/v1/bookings/{booking_id}/cancel", headers=customer_headers)
    assert res.status_code == 409
    assert "in advance" in res.json()["error"]["message"]


def test_customer_cannot_access_admin_endpoints(client: TestClient, customer_headers) -> None:
    assert client.get("/api/v1/admin/bookings", headers=customer_headers).status_code == 403
    assert client.get("/api/v1/users", headers=customer_headers).status_code == 403
    res = client.patch(
        "/api/v1/admin/bookings/1/status", json={"status": "CONFIRMED"}, headers=customer_headers
    )
    assert res.status_code == 403


def test_admin_full_lifecycle(client: TestClient, customer_headers, admin_headers, service) -> None:
    booking_id = create(client, customer_headers, service.id).json()["id"]
    url = f"/api/v1/admin/bookings/{booking_id}/status"
    for status in ["CONFIRMED", "IN_PROGRESS", "COMPLETED"]:
        res = client.patch(url, json={"status": status}, headers=admin_headers)
        assert res.status_code == 200, res.text
        assert res.json()["status"] == status

    detail = client.get(f"/api/v1/admin/bookings/{booking_id}", headers=admin_headers).json()
    history = [(h["from_status"], h["to_status"]) for h in detail["status_history"]]
    assert history == [
        (None, "PENDING"),
        ("PENDING", "CONFIRMED"),
        ("CONFIRMED", "IN_PROGRESS"),
        ("IN_PROGRESS", "COMPLETED"),
    ]
    assert detail["allowed_transitions"] == []

    # Completed bookings cannot be reopened.
    res = client.patch(url, json={"status": "PENDING"}, headers=admin_headers)
    assert res.status_code == 409
    assert res.json()["error"]["code"] == "invalid_status_transition"


def test_admin_invalid_transition(
    client: TestClient, customer_headers, admin_headers, service
) -> None:
    booking_id = create(client, customer_headers, service.id).json()["id"]
    res = client.patch(
        f"/api/v1/admin/bookings/{booking_id}/status",
        json={"status": "COMPLETED"},
        headers=admin_headers,
    )
    assert res.status_code == 409


def test_customer_cannot_cancel_in_progress(
    client: TestClient, customer_headers, admin_headers, service
) -> None:
    booking_id = create(client, customer_headers, service.id).json()["id"]
    for status in ["CONFIRMED", "IN_PROGRESS"]:
        client.patch(
            f"/api/v1/admin/bookings/{booking_id}/status",
            json={"status": status},
            headers=admin_headers,
        )
    res = client.post(f"/api/v1/bookings/{booking_id}/cancel", headers=customer_headers)
    assert res.status_code == 409


def test_admin_list_filters(
    client: TestClient, db: Session, customer_headers, admin_headers, service
) -> None:
    first = create(client, customer_headers, service.id, when=future(hours=24)).json()
    create(client, customer_headers, service.id, when=future(hours=24 * 10))
    client.patch(
        f"/api/v1/admin/bookings/{first['id']}/status",
        json={"status": "CONFIRMED"},
        headers=admin_headers,
    )

    all_ = client.get("/api/v1/admin/bookings", headers=admin_headers).json()
    assert all_["total"] == 2
    assert all_["items"][0]["user"]["email"] == "alice@example.com"

    confirmed = client.get(
        "/api/v1/admin/bookings", params={"status": "CONFIRMED"}, headers=admin_headers
    ).json()
    assert [b["id"] for b in confirmed["items"]] == [first["id"]]

    day = first["scheduled_at"][:10]
    by_date = client.get(
        "/api/v1/admin/bookings", params={"date_from": day, "date_to": day}, headers=admin_headers
    ).json()
    assert [b["id"] for b in by_date["items"]] == [first["id"]]

    bad = client.get(
        "/api/v1/admin/bookings",
        params={"date_from": "2030-02-01", "date_to": "2030-01-01"},
        headers=admin_headers,
    )
    assert bad.status_code == 422


def test_admin_stats_and_users(
    client: TestClient, customer_headers, admin_headers, service
) -> None:
    create(client, customer_headers, service.id)
    stats = client.get("/api/v1/admin/stats", headers=admin_headers).json()
    assert stats["total"] == 1
    assert stats["by_status"]["PENDING"] == 1
    assert stats["upcoming"] == 1

    users = client.get("/api/v1/users", params={"q": "alice"}, headers=admin_headers).json()
    assert [u["email"] for u in users["items"]] == ["alice@example.com"]


def test_not_found_uses_error_envelope(client: TestClient, admin_headers) -> None:
    res = client.get("/api/v1/admin/bookings/999", headers=admin_headers)
    assert res.status_code == 404
    assert res.json() == {
        "error": {"code": "not_found", "message": "Booking not found.", "details": None}
    }


def test_status_enum_unchanged() -> None:
    assert [s.value for s in BookingStatus] == [
        "PENDING",
        "CONFIRMED",
        "IN_PROGRESS",
        "COMPLETED",
        "CANCELLED",
    ]
