"""Booking notifications, executed as FastAPI background tasks (after the response is sent).

`LogEmailNotifier` writes the would-be email to the log. In production this would be an
SMTP/SES implementation, and the work would move to a queue (Celery/ARQ + Redis) for
retries and durability.
"""

import logging
from enum import StrEnum
from typing import Protocol

from sqlalchemy import select
from sqlalchemy.orm import joinedload

from app.db.session import SessionLocal
from app.models import Booking

logger = logging.getLogger("app.notifications")


class BookingEvent(StrEnum):
    CREATED = "created"
    CANCELLED = "cancelled"
    STATUS_CHANGED = "status_changed"


class Notifier(Protocol):
    def send(self, to: str, subject: str, body: str) -> None: ...


class LogEmailNotifier:
    def send(self, to: str, subject: str, body: str) -> None:
        logger.info("EMAIL to=%s subject=%r body=%r", to, subject, body)


notifier: Notifier = LogEmailNotifier()


def notify_booking_event(booking_id: int, event: BookingEvent) -> None:
    """Background task: uses its own DB session since the request session is closed."""
    try:
        with SessionLocal() as db:
            booking = db.scalar(
                select(Booking)
                .options(joinedload(Booking.user), joinedload(Booking.service))
                .where(Booking.id == booking_id)
            )
            if booking is None:
                return
            when = booking.scheduled_at.strftime("%Y-%m-%d %H:%M %Z")
            subjects = {
                BookingEvent.CREATED: f"Booking #{booking.id} received",
                BookingEvent.CANCELLED: f"Booking #{booking.id} cancelled",
                BookingEvent.STATUS_CHANGED: f"Booking #{booking.id} is now {booking.status}",
            }
            body = (
                f"Hi {booking.user.full_name}, your booking for {booking.service.name} "
                f"on {when} is {booking.status}."
            )
            notifier.send(booking.user.email, subjects[event], body)
    except Exception:  # A failed notification must never affect the booking itself.
        logger.exception("Failed to send notification for booking id=%s", booking_id)
