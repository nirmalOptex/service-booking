from datetime import datetime
from decimal import Decimal
from enum import StrEnum

from pydantic import BaseModel, Field, field_validator, model_validator

from app.schemas.common import ORMModel

Price = Decimal


class ServiceBase(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    description: str = Field(default="", max_length=5000)
    category: str = Field(min_length=2, max_length=60)
    price: Price = Field(ge=0, max_digits=10, decimal_places=2)
    duration_minutes: int = Field(gt=0, le=24 * 60)

    @field_validator("name", "category")
    @classmethod
    def strip(cls, value: str) -> str:
        return value.strip()


class ServiceCreate(ServiceBase):
    is_active: bool = True


class ServiceUpdate(BaseModel):
    """Partial update; only provided fields are changed."""

    name: str | None = Field(default=None, min_length=2, max_length=120)
    description: str | None = Field(default=None, max_length=5000)
    category: str | None = Field(default=None, min_length=2, max_length=60)
    price: Price | None = Field(default=None, ge=0, max_digits=10, decimal_places=2)
    duration_minutes: int | None = Field(default=None, gt=0, le=24 * 60)
    is_active: bool | None = None

    @model_validator(mode="after")
    def no_explicit_nulls(self) -> "ServiceUpdate":
        for field in self.model_fields_set:
            if getattr(self, field) is None:
                raise ValueError(f"'{field}' cannot be null.")
        return self


class ServiceRead(ORMModel):
    id: int
    name: str
    description: str
    category: str
    price: Price
    duration_minutes: int
    is_active: bool
    created_at: datetime
    updated_at: datetime


class ServiceSummary(ORMModel):
    id: int
    name: str
    category: str
    duration_minutes: int


class ServiceSort(StrEnum):
    NAME = "name"
    NAME_DESC = "-name"
    PRICE = "price"
    PRICE_DESC = "-price"
    NEWEST = "-created_at"
    OLDEST = "created_at"


class ServiceFilters(BaseModel):
    q: str | None = Field(default=None, max_length=100)
    category: str | None = None
    min_price: Decimal | None = Field(default=None, ge=0)
    max_price: Decimal | None = Field(default=None, ge=0)
    is_active: bool | None = None
    sort: ServiceSort = ServiceSort.NAME

    @model_validator(mode="after")
    def price_range(self) -> "ServiceFilters":
        if (
            self.min_price is not None
            and self.max_price is not None
            and self.min_price > self.max_price
        ):
            raise ValueError("min_price cannot be greater than max_price.")
        return self


class ServiceDeleteResult(BaseModel):
    id: int
    deleted: bool
    deactivated: bool
    message: str
