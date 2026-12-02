from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Query

from app.api.deps import AdminUser, DbSession, Pagination
from app.api.v1.serializers import to_booking_read
from app.models import BookingStatus
from app.notifications.notifier import BookingEvent, notify_booking_event
from app.schemas.booking import (
    AdminBookingRead,
    BookingDetail,
    BookingFilters,
    BookingStats,
    BookingStatusUpdate,
)
from app.schemas.common import ErrorResponse, Page
from app.services import booking_service

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get("/bookings", response_model=Page[AdminBookingRead])
def list_all_bookings(
    db: DbSession,
    _: AdminUser,
    pagination: Pagination,
    filters: Annotated[BookingFilters, Query()],
) -> Page[AdminBookingRead]:
    """All customer bookings, filterable by status, date range, service and customer."""
    items, total = booking_service.list_bookings(db, filters, pagination)
    return Page.build([to_booking_read(b, AdminBookingRead) for b in items], total, pagination)


@router.get(
    "/bookings/{booking_id}",
    response_model=BookingDetail,
    responses={404: {"model": ErrorResponse}},
)
def get_booking(booking_id: int, db: DbSession, _: AdminUser) -> BookingDetail:
    booking = booking_service.get_booking(db, booking_id, history=True)
    return to_booking_read(booking, BookingDetail)


@router.patch(
    "/bookings/{booking_id}/status",
    response_model=BookingDetail,
    responses={
        404: {"model": ErrorResponse},
        409: {"model": ErrorResponse, "description": "Invalid status transition"},
    },
)
def update_booking_status(
    booking_id: int,
    data: BookingStatusUpdate,
    db: DbSession,
    admin: AdminUser,
    background: BackgroundTasks,
) -> BookingDetail:
    booking = booking_service.update_status(db, admin, booking_id, data.status, data.note)
    event = (
        BookingEvent.CANCELLED
        if data.status == BookingStatus.CANCELLED
        else BookingEvent.STATUS_CHANGED
    )
    background.add_task(notify_booking_event, booking.id, event)
    return to_booking_read(booking, BookingDetail)


@router.get("/stats", response_model=BookingStats)
def stats(db: DbSession, _: AdminUser) -> BookingStats:
    return booking_service.get_stats(db)
