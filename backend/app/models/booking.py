from datetime import datetime
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Numeric,
    String,
    Text,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import ExcludeConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin
from app.models.enums import ACTIVE_BOOKING_STATUSES, BookingStatus

if TYPE_CHECKING:
    from app.models.service import Service
    from app.models.user import User

booking_status_enum = Enum(BookingStatus, name="booking_status")

_active_statuses_sql = ", ".join(f"'{s.value}'" for s in ACTIVE_BOOKING_STATUSES)


class Booking(TimestampMixin, Base):
    __tablename__ = "bookings"
    __table_args__ = (
        # A service can only be held by one non-terminal booking at any moment: active
        # bookings for the same service may not have overlapping [scheduled_at, ends_at)
        # ranges. Enforced by the database (btree_gist exclusion constraint), so two
        # concurrent requests can never double-book, even if both pass the app-level check.
        ExcludeConstraint(
            ("service_id", "="),
            (text("tstzrange(scheduled_at, ends_at, '[)')"), "&&"),
            name="ex_bookings_no_overlap",
            using="gist",
            where=text(f"status IN ({_active_statuses_sql})"),
        ),
        CheckConstraint("ends_at > scheduled_at", name="ends_after_start"),
        Index("ix_bookings_user_scheduled", "user_id", "scheduled_at"),
        Index("ix_bookings_status_scheduled", "status", "scheduled_at"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    service_id: Mapped[int] = mapped_column(
        ForeignKey("services.id", ondelete="RESTRICT"), nullable=False
    )
    scheduled_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    # scheduled_at + service duration, captured at booking time.
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    status: Mapped[BookingStatus] = mapped_column(
        booking_status_enum, nullable=False, default=BookingStatus.PENDING
    )
    # Price is captured at booking time so later price changes don't alter existing orders.
    price_snapshot: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    contact_phone: Mapped[str] = mapped_column(String(30), nullable=False)
    address: Mapped[str] = mapped_column(String(255), nullable=False)
    notes: Mapped[str | None] = mapped_column(Text)
    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    cancellation_reason: Mapped[str | None] = mapped_column(String(255))

    user: Mapped["User"] = relationship(back_populates="bookings", foreign_keys=[user_id])
    service: Mapped["Service"] = relationship(back_populates="bookings")
    status_history: Mapped[list["BookingStatusHistory"]] = relationship(
        back_populates="booking",
        cascade="all, delete-orphan",
        order_by="BookingStatusHistory.created_at",
    )


class BookingStatusHistory(Base):
    """Append-only audit log of every status change on a booking."""

    __tablename__ = "booking_status_history"

    id: Mapped[int] = mapped_column(primary_key=True)
    booking_id: Mapped[int] = mapped_column(
        ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False, index=True
    )
    from_status: Mapped[BookingStatus | None] = mapped_column(booking_status_enum)
    to_status: Mapped[BookingStatus] = mapped_column(booking_status_enum, nullable=False)
    changed_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    note: Mapped[str | None] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    booking: Mapped[Booking] = relationship(back_populates="status_history")
    changed_by: Mapped["User | None"] = relationship()
