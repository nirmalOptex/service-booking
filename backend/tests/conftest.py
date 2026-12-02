"""Tests run against a real PostgreSQL database (`TEST_DATABASE_URL`), because the booking
overlap guarantee relies on a Postgres exclusion constraint and row locks.

The schema is created by running the Alembic migrations, so the migrations are tested too.
Tables are truncated after every test.
"""

import os
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta

from dotenv import dotenv_values

# Point the app at the test database *before* any `app.*` module reads settings.
_root_env = dotenv_values(os.path.join(os.path.dirname(__file__), "..", "..", ".env"))
os.environ["DATABASE_URL"] = os.environ.get("TEST_DATABASE_URL") or _root_env.get(
    "TEST_DATABASE_URL", "postgresql+psycopg://booking:booking@localhost:5434/booking_test"
)
os.environ.setdefault("JWT_SECRET", "test-secret-" + "x" * 40)
os.environ["LOG_LEVEL"] = "WARNING"

import pytest  # noqa: E402
from alembic.config import Config  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import text  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from alembic import command  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.db.session import SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Service, User, UserRole  # noqa: E402

PASSWORD = "Password123"


@pytest.fixture(scope="session", autouse=True)
def _migrate() -> Iterator[None]:
    cfg = Config(os.path.join(os.path.dirname(__file__), "..", "alembic.ini"))
    cfg.set_main_option("script_location", os.path.join(os.path.dirname(__file__), "..", "alembic"))
    command.downgrade(cfg, "base")
    command.upgrade(cfg, "head")
    yield


@pytest.fixture(autouse=True)
def _clean_tables() -> Iterator[None]:
    yield
    with engine.begin() as conn:
        conn.execute(
            text(
                "TRUNCATE booking_status_history, bookings, refresh_tokens, services, users "
                "RESTART IDENTITY CASCADE"
            )
        )


@pytest.fixture
def db() -> Iterator[Session]:
    with SessionLocal() as session:
        yield session


@pytest.fixture
def client() -> Iterator[TestClient]:
    with TestClient(app) as c:
        yield c


def make_user(db: Session, email: str, role: UserRole = UserRole.CUSTOMER, **kw) -> User:
    user = User(
        email=email,
        full_name=kw.pop("full_name", email.split("@")[0].title()),
        hashed_password=hash_password(PASSWORD),
        role=role,
        **kw,
    )
    db.add(user)
    db.commit()
    return user


def make_service(db: Session, name: str = "Deep Cleaning", **kw) -> Service:
    service = Service(
        name=name,
        description=kw.pop("description", "A thorough clean"),
        category=kw.pop("category", "Cleaning"),
        price=kw.pop("price", 100),
        duration_minutes=kw.pop("duration_minutes", 60),
        **kw,
    )
    db.add(service)
    db.commit()
    return service


def login(client: TestClient, email: str) -> dict[str, str]:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": PASSWORD})
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def future(hours: int = 48, minute: int = 0) -> str:
    dt = (datetime.now(UTC) + timedelta(hours=hours)).replace(
        minute=minute, second=0, microsecond=0
    )
    return dt.isoformat()


@pytest.fixture
def customer(db: Session) -> User:
    return make_user(db, "alice@example.com")


@pytest.fixture
def other_customer(db: Session) -> User:
    return make_user(db, "bob@example.com")


@pytest.fixture
def admin(db: Session) -> User:
    return make_user(db, "admin@example.com", role=UserRole.ADMIN)


@pytest.fixture
def customer_headers(client: TestClient, customer: User) -> dict[str, str]:
    return login(client, customer.email)


@pytest.fixture
def admin_headers(client: TestClient, admin: User) -> dict[str, str]:
    return login(client, admin.email)


@pytest.fixture
def service(db: Session) -> Service:
    return make_service(db)
