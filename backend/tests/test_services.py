from fastapi.testclient import TestClient

from tests.conftest import make_service

NEW_SERVICE = {
    "name": "AC Repair",
    "description": "Fix your AC",
    "category": "Appliance",
    "price": "79.50",
    "duration_minutes": 90,
}


def test_customer_cannot_create_service(client: TestClient, customer_headers) -> None:
    res = client.post("/api/v1/services", json=NEW_SERVICE, headers=customer_headers)
    assert res.status_code == 403


def test_anonymous_cannot_create_service(client: TestClient) -> None:
    assert client.post("/api/v1/services", json=NEW_SERVICE).status_code == 401


def test_admin_crud(client: TestClient, admin_headers) -> None:
    res = client.post("/api/v1/services", json=NEW_SERVICE, headers=admin_headers)
    assert res.status_code == 201
    service_id = res.json()["id"]
    assert res.json()["price"] == "79.50"

    res = client.patch(
        f"/api/v1/services/{service_id}", json={"price": "99.00"}, headers=admin_headers
    )
    assert res.status_code == 200
    assert res.json()["price"] == "99.00"
    assert res.json()["name"] == "AC Repair"

    res = client.delete(f"/api/v1/services/{service_id}", headers=admin_headers)
    assert res.status_code == 200
    assert res.json()["deleted"] is True
    assert client.get(f"/api/v1/services/{service_id}").status_code == 404


def test_duplicate_name_conflict(client: TestClient, admin_headers, service) -> None:
    res = client.post(
        "/api/v1/services",
        json={**NEW_SERVICE, "name": service.name.upper()},
        headers=admin_headers,
    )
    assert res.status_code == 409


def test_invalid_price_rejected(client: TestClient, admin_headers) -> None:
    res = client.post(
        "/api/v1/services", json={**NEW_SERVICE, "price": "-1"}, headers=admin_headers
    )
    assert res.status_code == 422


def test_patch_rejects_explicit_null(client: TestClient, admin_headers, service) -> None:
    res = client.patch(
        f"/api/v1/services/{service.id}", json={"price": None}, headers=admin_headers
    )
    assert res.status_code == 422


def test_inactive_services_hidden_from_customers(
    client: TestClient, db, admin_headers, customer_headers
) -> None:
    make_service(db, "Active One")
    hidden = make_service(db, "Hidden One", is_active=False)

    public = client.get("/api/v1/services").json()
    assert [s["name"] for s in public["items"]] == ["Active One"]
    assert client.get(f"/api/v1/services/{hidden.id}", headers=customer_headers).status_code == 404

    admin_view = client.get("/api/v1/services", headers=admin_headers).json()
    assert admin_view["total"] == 2
    inactive = client.get("/api/v1/services?is_active=false", headers=admin_headers).json()
    assert [s["name"] for s in inactive["items"]] == ["Hidden One"]


def test_search_filter_sort_and_paginate(client: TestClient, db) -> None:
    make_service(db, "Kitchen Cleaning", category="Cleaning", price=50)
    make_service(db, "Sofa Cleaning", category="Cleaning", price=30)
    make_service(db, "Pipe Fix", category="Plumbing", price=40, description="leaky pipes")

    res = client.get("/api/v1/services", params={"q": "clean", "sort": "price"}).json()
    assert [s["name"] for s in res["items"]] == ["Sofa Cleaning", "Kitchen Cleaning"]

    res = client.get("/api/v1/services", params={"category": "plumbing"}).json()
    assert [s["name"] for s in res["items"]] == ["Pipe Fix"]

    res = client.get("/api/v1/services", params={"min_price": 35, "max_price": 45}).json()
    assert [s["name"] for s in res["items"]] == ["Pipe Fix"]

    res = client.get("/api/v1/services", params={"size": 2, "page": 2, "sort": "-price"}).json()
    assert res["total"] == 3 and res["pages"] == 2
    assert [s["name"] for s in res["items"]] == ["Sofa Cleaning"]

    assert client.get("/api/v1/services/categories").json() == ["Cleaning", "Plumbing"]


def test_invalid_price_range(client: TestClient) -> None:
    res = client.get("/api/v1/services", params={"min_price": 50, "max_price": 10})
    assert res.status_code == 422


def test_delete_service_with_bookings_deactivates(
    client: TestClient, admin_headers, customer_headers, service
) -> None:
    from tests.conftest import future

    client.post(
        "/api/v1/bookings",
        json={
            "service_id": service.id,
            "scheduled_at": future(),
            "contact_phone": "9800000000",
            "address": "1 Main Street",
        },
        headers=customer_headers,
    )
    res = client.delete(f"/api/v1/services/{service.id}", headers=admin_headers)
    assert res.status_code == 200
    assert res.json() == {**res.json(), "deleted": False, "deactivated": True}
    assert (
        client.get(f"/api/v1/services/{service.id}", headers=admin_headers).json()["is_active"]
        is False
    )
