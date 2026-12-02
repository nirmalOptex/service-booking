from datetime import UTC, datetime, timedelta

import pytest

from app.core.exceptions import BusinessRuleError, InvalidStatusTransitionError
from app.models.enums import BookingStatus as S
from app.services import booking_rules

NOW = datetime(2030, 1, 1, 12, 0, tzinfo=UTC)

VALID = {
    (S.PENDING, S.CONFIRMED),
    (S.PENDING, S.CANCELLED),
    (S.CONFIRMED, S.IN_PROGRESS),
    (S.CONFIRMED, S.CANCELLED),
    (S.IN_PROGRESS, S.COMPLETED),
}


@pytest.mark.parametrize("current", list(S))
@pytest.mark.parametrize("target", list(S))
def test_transition_matrix(current: S, target: S) -> None:
    expected = (current, target) in VALID
    assert booking_rules.can_transition(current, target) is expected
    if expected:
        booking_rules.ensure_transition(current, target)
    else:
        with pytest.raises(InvalidStatusTransitionError):
            booking_rules.ensure_transition(current, target)


@pytest.mark.parametrize("terminal", [S.COMPLETED, S.CANCELLED])
def test_terminal_statuses_cannot_be_reopened(terminal: S) -> None:
    assert booking_rules.allowed_transitions(terminal) == []


def test_allowed_transitions_are_ordered() -> None:
    assert booking_rules.allowed_transitions(S.PENDING) == [S.CONFIRMED, S.CANCELLED]


@pytest.mark.parametrize("status", [S.PENDING, S.CONFIRMED])
def test_customer_can_cancel_before_cutoff(status: S) -> None:
    assert (
        booking_rules.customer_cancel_block_reason(
            status, NOW + timedelta(hours=3), NOW, cutoff_hours=2
        )
        is None
    )


def test_customer_cannot_cancel_inside_cutoff() -> None:
    reason = booking_rules.customer_cancel_block_reason(
        S.PENDING, NOW + timedelta(hours=1), NOW, cutoff_hours=2
    )
    assert reason and "2 hours" in reason


@pytest.mark.parametrize("status", [S.IN_PROGRESS, S.COMPLETED, S.CANCELLED])
def test_customer_cannot_cancel_in_status(status: S) -> None:
    assert booking_rules.customer_cancel_block_reason(
        status, NOW + timedelta(days=5), NOW, cutoff_hours=2
    )


def test_schedule_must_be_in_future() -> None:
    with pytest.raises(BusinessRuleError):
        booking_rules.validate_schedule(NOW - timedelta(minutes=1), NOW, 90)


def test_schedule_max_days_ahead() -> None:
    booking_rules.validate_schedule(NOW + timedelta(days=90), NOW, 90)
    with pytest.raises(BusinessRuleError):
        booking_rules.validate_schedule(NOW + timedelta(days=91), NOW, 90)
