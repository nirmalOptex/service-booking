from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Query, status

from app.api.deps import CustomerUser, DbSession, Pagination
from app.api.v1.serializers import to_booking_read
from app.models import BookingStatus
from app.notifications.notifier import BookingEvent, notify_booking_event
from app.schemas.booking import (
    BookingCancel,
    BookingCreate,
    BookingFilters,
    BookingRead,
    BookingSort,
)
from app.schemas.common import ErrorResponse, Page
from app.services import booking_service

router = APIRouter(prefix="/bookings", tags=["Bookings (customer)"])


@router.post(
    "",
    response_model=BookingRead,
    status_code=status.HTTP_201_CREATED,
    responses={
        404: {"model": ErrorResponse},
        409: {"model": ErrorResponse, "description": "Time slot already booked"},
        422: {"model": ErrorResponse},
    },
)
def create_booking(
    data: BookingCreate, db: DbSession, user: CustomerUser, background: BackgroundTasks
) -> BookingRead:
    booking = booking_service.create_booking(db, user, data)
    background.add_task(notify_booking_event, booking.id, BookingEvent.CREATED)
    return to_booking_read(booking, BookingRead)


@router.get("", response_model=Page[BookingRead])
def my_bookings(
    db: DbSession,
    user: CustomerUser,
    pagination: Pagination,
    status_filter: Annotated[BookingStatus | None, Query(alias="status")] = None,
    sort: BookingSort = BookingSort.SCHEDULED_DESC,
) -> Page[BookingRead]:
    """The current customer's booking history."""
    filters = BookingFilters(status=status_filter, sort=sort)
    items, total = booking_service.list_bookings(db, filters, pagination, owner_id=user.id)
    return Page.build([to_booking_read(b, BookingRead) for b in items], total, pagination)


@router.get("/{booking_id}", response_model=BookingRead, responses={404: {"model": ErrorResponse}})
def get_my_booking(booking_id: int, db: DbSession, user: CustomerUser) -> BookingRead:
    booking = booking_service.get_booking(db, booking_id, owner_id=user.id)
    return to_booking_read(booking, BookingRead)


@router.post(
    "/{booking_id}/cancel",
    response_model=BookingRead,
    responses={404: {"model": ErrorResponse}, 409: {"model": ErrorResponse}},
)
def cancel_my_booking(
    booking_id: int,
    db: DbSession,
    user: CustomerUser,
    background: BackgroundTasks,
    data: BookingCancel | None = None,
) -> BookingRead:
    """Cancel a PENDING or CONFIRMED booking (subject to the cancellation cutoff)."""
    booking = booking_service.cancel_booking(db, user, booking_id, data.reason if data else None)
    background.add_task(notify_booking_event, booking.id, BookingEvent.CANCELLED)
    return to_booking_read(booking, BookingRead)
