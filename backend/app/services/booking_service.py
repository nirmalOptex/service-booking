import logging
from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal

from sqlalchemy import Select, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload, selectinload

from app.core.config import settings
from app.core.exceptions import ConflictError, NotFoundError
from app.models import Booking, BookingStatus, BookingStatusHistory, Service, User, UserRole
from app.models.enums import ACTIVE_BOOKING_STATUSES
from app.schemas.booking import BookingCreate, BookingFilters, BookingSort, BookingStats
from app.schemas.common import PaginationParams
from app.services import booking_rules

logger = logging.getLogger(__name__)

SORT_COLUMNS = {
    BookingSort.SCHEDULED: Booking.scheduled_at.asc(),
    BookingSort.SCHEDULED_DESC: Booking.scheduled_at.desc(),
    BookingSort.CREATED: Booking.created_at.asc(),
    BookingSort.CREATED_DESC: Booking.created_at.desc(),
}

SLOT_TAKEN_MESSAGE = "This time slot is already booked for the selected service."


def _now() -> datetime:
    return datetime.now(UTC)


def _day_start(day: date) -> datetime:
    return datetime.combine(day, time.min, tzinfo=UTC)


# ---------- queries ----------


def _with_relations(stmt: Select, *, history: bool = False) -> Select:
    # Many-to-one relations are joined in the same query; history is a separate IN query.
    stmt = stmt.options(joinedload(Booking.service), joinedload(Booking.user))
    if history:
        stmt = stmt.options(
            selectinload(Booking.status_history).joinedload(BookingStatusHistory.changed_by)
        )
    return stmt


def list_bookings(
    db: Session,
    filters: BookingFilters,
    params: PaginationParams,
    owner_id: int | None = None,
) -> tuple[list[Booking], int]:
    """List bookings. `owner_id` scopes the result to a single customer."""
    stmt = select(Booking)
    if owner_id is not None:
        stmt = stmt.where(Booking.user_id == owner_id)
    elif filters.user_id is not None:
        stmt = stmt.where(Booking.user_id == filters.user_id)
    if filters.status:
        stmt = stmt.where(Booking.status == filters.status)
    if filters.service_id:
        stmt = stmt.where(Booking.service_id == filters.service_id)
    if filters.date_from:
        stmt = stmt.where(Booking.scheduled_at >= _day_start(filters.date_from))
    if filters.date_to:
        stmt = stmt.where(Booking.scheduled_at < _day_start(filters.date_to + timedelta(days=1)))

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    items = db.scalars(
        _with_relations(stmt)
        .order_by(SORT_COLUMNS[filters.sort], Booking.id.desc())
        .offset(params.offset)
        .limit(params.size)
    ).all()
    return list(items), total


def get_booking(
    db: Session, booking_id: int, owner_id: int | None = None, *, history: bool = False
) -> Booking:
    stmt = _with_relations(select(Booking).where(Booking.id == booking_id), history=history)
    if owner_id is not None:
        stmt = stmt.where(Booking.user_id == owner_id)
    booking = db.scalar(stmt)
    # Another customer's booking is reported as "not found" so its existence isn't leaked.
    if booking is None:
        raise NotFoundError("Booking not found.")
    return booking


def _lock_booking(db: Session, booking_id: int, owner_id: int | None = None) -> Booking:
    """Load a booking with a row lock (SELECT ... FOR UPDATE) so concurrent status
    changes on the same booking are serialized."""
    stmt = select(Booking).where(Booking.id == booking_id).with_for_update()
    if owner_id is not None:
        stmt = stmt.where(Booking.user_id == owner_id)
    booking = db.scalar(stmt)
    if booking is None:
        raise NotFoundError("Booking not found.")
    return booking


def _has_overlap(db: Session, service_id: int, start: datetime, end: datetime) -> bool:
    stmt = select(Booking.id).where(
        Booking.service_id == service_id,
        Booking.status.in_(ACTIVE_BOOKING_STATUSES),
        Booking.scheduled_at < end,
        Booking.ends_at > start,
    )
    return db.scalar(stmt.limit(1)) is not None


# ---------- commands ----------


def create_booking(db: Session, customer: User, data: BookingCreate) -> Booking:
    service = db.get(Service, data.service_id)
    if service is None or not service.is_active:
        raise NotFoundError("Service not found or no longer available.")

    start = data.scheduled_at.astimezone(UTC).replace(second=0, microsecond=0)
    booking_rules.validate_schedule(start, _now(), settings.max_booking_days_ahead)
    end = start + timedelta(minutes=service.duration_minutes)

    # Fast, friendly check. The exclusion constraint is the real guarantee under concurrency.
    if _has_overlap(db, service.id, start, end):
        raise ConflictError(SLOT_TAKEN_MESSAGE)

    booking = Booking(
        user_id=customer.id,
        service_id=service.id,
        scheduled_at=start,
        ends_at=end,
        status=BookingStatus.PENDING,
        price_snapshot=service.price,
        contact_phone=data.contact_phone.strip(),
        address=data.address,
        notes=data.notes or None,
    )
    booking.status_history.append(
        BookingStatusHistory(
            from_status=None,
            to_status=BookingStatus.PENDING,
            changed_by_id=customer.id,
            note="Booking created",
        )
    )
    db.add(booking)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        if "ex_bookings_no_overlap" in str(exc.orig):
            raise ConflictError(SLOT_TAKEN_MESSAGE) from exc
        raise
    logger.info("Booking id=%s created by user id=%s", booking.id, customer.id)
    return get_booking(db, booking.id)


def _apply_status(booking: Booking, target: BookingStatus, actor: User, note: str | None) -> None:
    previous = booking.status
    booking.status = target
    if target == BookingStatus.CANCELLED:
        booking.cancelled_at = _now()
        booking.cancellation_reason = note
    booking.status_history.append(
        BookingStatusHistory(
            from_status=previous, to_status=target, changed_by_id=actor.id, note=note
        )
    )


def cancel_booking(db: Session, customer: User, booking_id: int, reason: str | None) -> Booking:
    booking = _lock_booking(db, booking_id, owner_id=customer.id)
    block_reason = booking_rules.customer_cancel_block_reason(
        booking.status, booking.scheduled_at, _now(), settings.cancellation_cutoff_hours
    )
    if block_reason:
        raise ConflictError(block_reason, details={"status": booking.status})
    _apply_status(booking, BookingStatus.CANCELLED, customer, reason or "Cancelled by customer")
    db.commit()
    logger.info("Booking id=%s cancelled by customer id=%s", booking_id, customer.id)
    return get_booking(db, booking_id)


def update_status(
    db: Session, admin: User, booking_id: int, target: BookingStatus, note: str | None
) -> Booking:
    booking = _lock_booking(db, booking_id)
    booking_rules.ensure_transition(booking.status, target)
    previous = booking.status
    _apply_status(booking, target, admin, note)
    db.commit()
    logger.info(
        "Booking id=%s status %s -> %s by admin id=%s", booking_id, previous, target, admin.id
    )
    return get_booking(db, booking_id, history=True)


# ---------- presentation helpers ----------


def customer_can_cancel(booking: Booking) -> bool:
    return (
        booking_rules.customer_cancel_block_reason(
            booking.status, booking.scheduled_at, _now(), settings.cancellation_cutoff_hours
        )
        is None
    )


def get_stats(db: Session) -> BookingStats:
    counts = dict(db.execute(select(Booking.status, func.count()).group_by(Booking.status)).all())
    by_status = {s: counts.get(s, 0) for s in BookingStatus}
    upcoming = (
        db.scalar(
            select(func.count()).where(
                Booking.status.in_(ACTIVE_BOOKING_STATUSES), Booking.scheduled_at >= _now()
            )
        )
        or 0
    )
    revenue = db.scalar(
        select(func.coalesce(func.sum(Booking.price_snapshot), 0)).where(
            Booking.status == BookingStatus.COMPLETED
        )
    )
    customers = db.scalar(select(func.count()).where(User.role == UserRole.CUSTOMER)) or 0
    services = db.scalar(select(func.count()).where(Service.is_active.is_(True))) or 0
    return BookingStats(
        total=sum(by_status.values()),
        by_status=by_status,
        upcoming=upcoming,
        revenue_completed=Decimal(revenue or 0),
        total_customers=customers,
        active_services=services,
    )
