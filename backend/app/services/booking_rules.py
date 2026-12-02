"""Pure booking business rules (no database access), so they are trivially unit-testable."""

from datetime import datetime, timedelta

from app.core.exceptions import BusinessRuleError, InvalidStatusTransitionError
from app.models.enums import BookingStatus

S = BookingStatus

# The booking lifecycle. COMPLETED and CANCELLED are terminal: reopening a closed booking
# is deliberately not supported; the customer creates a new booking instead.
ALLOWED_TRANSITIONS: dict[BookingStatus, frozenset[BookingStatus]] = {
    S.PENDING: frozenset({S.CONFIRMED, S.CANCELLED}),
    S.CONFIRMED: frozenset({S.IN_PROGRESS, S.CANCELLED}),
    S.IN_PROGRESS: frozenset({S.COMPLETED}),
    S.COMPLETED: frozenset(),
    S.CANCELLED: frozenset(),
}

CUSTOMER_CANCELLABLE = frozenset({S.PENDING, S.CONFIRMED})

# Stable ordering for API responses / UI buttons.
_STATUS_ORDER = list(BookingStatus)


def allowed_transitions(current: BookingStatus) -> list[BookingStatus]:
    return sorted(ALLOWED_TRANSITIONS[current], key=_STATUS_ORDER.index)


def can_transition(current: BookingStatus, target: BookingStatus) -> bool:
    return target in ALLOWED_TRANSITIONS[current]


def ensure_transition(current: BookingStatus, target: BookingStatus) -> None:
    if not can_transition(current, target):
        allowed = ", ".join(allowed_transitions(current)) or "none (terminal status)"
        raise InvalidStatusTransitionError(
            f"Cannot change booking status from {current} to {target}.",
            details={"current": current, "requested": target, "allowed": allowed},
        )


def customer_cancel_block_reason(
    status: BookingStatus, scheduled_at: datetime, now: datetime, cutoff_hours: int
) -> str | None:
    """Return why a customer may not cancel, or None if cancellation is allowed."""
    if status not in CUSTOMER_CANCELLABLE:
        return f"A {status} booking cannot be cancelled."
    if scheduled_at - now < timedelta(hours=cutoff_hours):
        return f"Bookings can only be cancelled at least {cutoff_hours} hours in advance."
    return None


def validate_schedule(scheduled_at: datetime, now: datetime, max_days_ahead: int) -> None:
    if scheduled_at <= now:
        raise BusinessRuleError(
            "Booking time must be in the future.", details={"field": "scheduled_at"}
        )
    if scheduled_at > now + timedelta(days=max_days_ahead):
        raise BusinessRuleError(
            f"Bookings can be made at most {max_days_ahead} days in advance.",
            details={"field": "scheduled_at"},
        )
