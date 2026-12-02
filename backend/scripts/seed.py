"""Idempotent demo data: an admin, a demo customer and a set of services.

Run with: uv run python -m scripts.seed
"""

import logging
from decimal import Decimal

from sqlalchemy import select

from app.core.config import settings
from app.core.logging import configure_logging
from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models import Service, User, UserRole

logger = logging.getLogger("seed")

SERVICES = [
    (
        "Home Deep Cleaning",
        "Cleaning",
        "149.00",
        180,
        "Complete top-to-bottom cleaning of kitchen, bathrooms, bedrooms and living areas.",
    ),
    (
        "Bathroom Cleaning",
        "Cleaning",
        "49.00",
        60,
        "Descaling, disinfecting and polishing of one bathroom.",
    ),
    (
        "AC Servicing",
        "Appliance Repair",
        "59.00",
        60,
        "Filter cleaning, gas pressure check and performance tune-up for split/window ACs.",
    ),
    (
        "Washing Machine Repair",
        "Appliance Repair",
        "69.00",
        90,
        "Diagnosis and repair of common washing machine faults. Parts billed separately.",
    ),
    (
        "Electrical Wiring Check",
        "Electrical",
        "39.00",
        45,
        "Safety inspection of sockets, switches and the distribution board.",
    ),
    (
        "Fan & Light Installation",
        "Electrical",
        "29.00",
        30,
        "Installation of ceiling fans, light fixtures or switches (per item).",
    ),
    ("Leak Repair", "Plumbing", "45.00", 60, "Fixing leaking taps, pipes or toilet cisterns."),
    (
        "Haircut at Home",
        "Salon",
        "25.00",
        45,
        "Professional haircut and styling in the comfort of your home.",
    ),
    (
        "Full Home Painting Consultation",
        "Painting",
        "0.00",
        30,
        "Free on-site consultation and quotation for interior painting.",
    ),
]


def _ensure_user(db, email: str, password: str, name: str, role: UserRole) -> None:
    if db.scalar(select(User.id).where(User.email == email)):
        logger.info("User %s already exists", email)
        return
    db.add(User(email=email, full_name=name, hashed_password=hash_password(password), role=role))
    logger.info("Created %s user %s", role, email)


def seed() -> None:
    with SessionLocal() as db:
        _ensure_user(
            db,
            settings.seed_admin_email,
            settings.seed_admin_password,
            "Admin User",
            UserRole.ADMIN,
        )
        _ensure_user(
            db,
            settings.seed_customer_email,
            settings.seed_customer_password,
            "Demo Customer",
            UserRole.CUSTOMER,
        )
        existing = set(db.scalars(select(Service.name)).all())
        for name, category, price, duration, description in SERVICES:
            if name in existing:
                continue
            db.add(
                Service(
                    name=name,
                    category=category,
                    price=Decimal(price),
                    duration_minutes=duration,
                    description=description,
                )
            )
            logger.info("Created service %s", name)
        db.commit()


if __name__ == "__main__":
    configure_logging("INFO")
    seed()
