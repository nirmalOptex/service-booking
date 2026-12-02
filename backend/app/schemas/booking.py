from datetime import date, datetime
from decimal import Decimal
from enum import StrEnum

from pydantic import AwareDatetime, BaseModel, Field, field_validator, model_validator

from app.models.enums import BookingStatus
from app.schemas.common import ORMModel
from app.schemas.service import ServiceSummary
from app.schemas.user import UserSummary


class BookingCreate(BaseModel):
    service_id: int = Field(gt=0)
    scheduled_at: AwareDatetime = Field(
        description="Booking start time, ISO-8601 with timezone offset."
    )
    contact_phone: str = Field(min_length=6, max_length=30, pattern=r"^\+?[0-9\s\-()]{6,30}$")
    address: str = Field(min_length=5, max_length=255)
    notes: str | None = Field(default=None, max_length=2000)

    @field_validator("address", "notes")
    @classmethod
    def strip(cls, value: str | None) -> str | None:
        return value.strip() if value else value


class BookingCancel(BaseModel):
    reason: str | None = Field(default=None, max_length=255)


class BookingStatusUpdate(BaseModel):
    status: BookingStatus
    note: str | None = Field(default=None, max_length=255)


class BookingStatusHistoryRead(ORMModel):
    id: int
    from_status: BookingStatus | None
    to_status: BookingStatus
    note: str | None
    changed_by: UserSummary | None
    created_at: datetime


class BookingRead(ORMModel):
    id: int
    status: BookingStatus
    scheduled_at: datetime
    price_snapshot: Decimal
    contact_phone: str
    address: str
    notes: str | None
    cancelled_at: datetime | None
    cancellation_reason: str | None
    created_at: datetime
    updated_at: datetime
    service: ServiceSummary
    allowed_transitions: list[BookingStatus] = []
    can_cancel: bool = False


class AdminBookingRead(BookingRead):
    user: UserSummary


class BookingDetail(AdminBookingRead):
    status_history: list[BookingStatusHistoryRead]


class BookingSort(StrEnum):
    SCHEDULED = "scheduled_at"
    SCHEDULED_DESC = "-scheduled_at"
    CREATED = "created_at"
    CREATED_DESC = "-created_at"


class BookingFilters(BaseModel):
    status: BookingStatus | None = None
    date_from: date | None = None
    date_to: date | None = None
    service_id: int | None = None
    user_id: int | None = None
    sort: BookingSort = BookingSort.SCHEDULED_DESC

    @model_validator(mode="after")
    def date_range(self) -> "BookingFilters":
        if self.date_from and self.date_to and self.date_from > self.date_to:
            raise ValueError("date_from cannot be after date_to.")
        return self


class BookingStats(BaseModel):
    total: int
    by_status: dict[BookingStatus, int]
    upcoming: int
    revenue_completed: Decimal
    total_customers: int
    active_services: int
