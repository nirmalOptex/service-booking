from datetime import timedelta

from fastapi.testclient import TestClient

from app.core import security
from app.core.config import settings
from app.models import UserRole

REGISTER = {"email": "New.User@Example.com", "full_name": "New User", "password": "Secret123"}


def test_register_creates_customer_and_returns_token(client: TestClient) -> None:
    res = client.post("/api/v1/auth/register", json=REGISTER)
    assert res.status_code == 201
    body = res.json()
    assert body["user"]["email"] == "new.user@example.com"
    assert body["user"]["role"] == "CUSTOMER"
    assert "hashed_password" not in body["user"]
    assert settings.refresh_cookie_name in res.cookies


def test_register_ignores_role_escalation(client: TestClient) -> None:
    res = client.post("/api/v1/auth/register", json={**REGISTER, "role": "ADMIN"})
    assert res.json()["user"]["role"] == "CUSTOMER"


def test_register_duplicate_email_conflict(client: TestClient) -> None:
    client.post("/api/v1/auth/register", json=REGISTER)
    res = client.post("/api/v1/auth/register", json={**REGISTER, "email": "new.user@example.com"})
    assert res.status_code == 409
    assert res.json()["error"]["code"] == "conflict"


def test_register_validation_errors(client: TestClient) -> None:
    res = client.post(
        "/api/v1/auth/register",
        json={"email": "not-an-email", "full_name": "A", "password": "short"},
    )
    assert res.status_code == 422
    error = res.json()["error"]
    assert error["code"] == "validation_error"
    assert {d["field"] for d in error["details"]} == {"email", "full_name", "password"}


def test_login_and_me(client: TestClient, customer) -> None:
    res = client.post(
        "/api/v1/auth/login", json={"email": "ALICE@example.com", "password": "Password123"}
    )
    assert res.status_code == 200
    token = res.json()["access_token"]
    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == customer.email


def test_login_wrong_password(client: TestClient, customer) -> None:
    res = client.post("/api/v1/auth/login", json={"email": customer.email, "password": "nope"})
    assert res.status_code == 401
    assert res.json()["error"]["message"] == "Invalid email or password."


def test_login_inactive_user(client: TestClient, db, customer) -> None:
    customer.is_active = False
    db.commit()
    res = client.post(
        "/api/v1/auth/login", json={"email": customer.email, "password": "Password123"}
    )
    assert res.status_code == 401


def test_me_requires_token(client: TestClient) -> None:
    assert client.get("/api/v1/auth/me").status_code == 401


def test_expired_access_token_rejected(client: TestClient, customer) -> None:
    token, _ = security._create_token(
        customer.id, UserRole.CUSTOMER, "access", timedelta(seconds=-1)
    )
    res = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 401
    assert res.json()["error"]["message"] == "Token has expired."


def test_refresh_token_cannot_be_used_as_access_token(client: TestClient, customer) -> None:
    token, _ = security.create_refresh_token(customer.id, UserRole.CUSTOMER)
    res = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 401


def test_tampered_token_rejected(client: TestClient, customer_headers) -> None:
    headers = {"Authorization": customer_headers["Authorization"][:-2] + "xx"}
    assert client.get("/api/v1/auth/me", headers=headers).status_code == 401


def test_refresh_rotates_and_detects_reuse(client: TestClient, customer) -> None:
    client.post("/api/v1/auth/login", json={"email": customer.email, "password": "Password123"})
    old_refresh = client.cookies.get(settings.refresh_cookie_name)

    res = client.post("/api/v1/auth/refresh")
    assert res.status_code == 200
    new_refresh = client.cookies.get(settings.refresh_cookie_name)
    assert new_refresh and new_refresh != old_refresh

    # Replaying the old (rotated) token is treated as theft: all sessions are revoked.
    client.cookies.set(settings.refresh_cookie_name, old_refresh)
    assert client.post("/api/v1/auth/refresh").status_code == 401
    client.cookies.set(settings.refresh_cookie_name, new_refresh)
    assert client.post("/api/v1/auth/refresh").status_code == 401


def test_logout_revokes_refresh_token(client: TestClient, customer) -> None:
    client.post("/api/v1/auth/login", json={"email": customer.email, "password": "Password123"})
    token = client.cookies.get(settings.refresh_cookie_name)
    assert client.post("/api/v1/auth/logout").status_code == 204
    client.cookies.set(settings.refresh_cookie_name, token)
    assert client.post("/api/v1/auth/refresh").status_code == 401


def test_refresh_without_cookie(client: TestClient) -> None:
    assert client.post("/api/v1/auth/refresh").status_code == 401
