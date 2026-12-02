from typing import Annotated

from fastapi import APIRouter, Query, status

from app.api.deps import AdminUser, DbSession, OptionalUser, Pagination
from app.models import UserRole
from app.schemas.common import ErrorResponse, Page
from app.schemas.service import (
    ServiceCreate,
    ServiceDeleteResult,
    ServiceFilters,
    ServiceRead,
    ServiceUpdate,
)
from app.services import catalog_service

router = APIRouter(prefix="/services", tags=["Services"])


def _is_admin(user) -> bool:
    return user is not None and user.role == UserRole.ADMIN


@router.get("", response_model=Page[ServiceRead])
def list_services(
    db: DbSession,
    pagination: Pagination,
    filters: Annotated[ServiceFilters, Query()],
    user: OptionalUser,
) -> Page[ServiceRead]:
    """Browse services with search (`q`), category / price filters, sorting and pagination.

    Customers and anonymous users only see active services; admins can filter with
    `is_active` (omit it to see all)."""
    if not _is_admin(user):
        filters.is_active = True
    items, total = catalog_service.list_services(db, filters, pagination)
    return Page.build([ServiceRead.model_validate(s) for s in items], total, pagination)


@router.get("/categories", response_model=list[str])
def list_categories(db: DbSession, user: OptionalUser) -> list[str]:
    return catalog_service.list_categories(db, active_only=not _is_admin(user))


@router.get("/{service_id}", response_model=ServiceRead, responses={404: {"model": ErrorResponse}})
def get_service(service_id: int, db: DbSession, user: OptionalUser) -> ServiceRead:
    service = catalog_service.get_service(db, service_id, include_inactive=_is_admin(user))
    return ServiceRead.model_validate(service)


@router.post(
    "",
    response_model=ServiceRead,
    status_code=status.HTTP_201_CREATED,
    responses={403: {"model": ErrorResponse}, 409: {"model": ErrorResponse}},
)
def create_service(data: ServiceCreate, db: DbSession, _: AdminUser) -> ServiceRead:
    return ServiceRead.model_validate(catalog_service.create_service(db, data))


@router.patch(
    "/{service_id}",
    response_model=ServiceRead,
    responses={
        403: {"model": ErrorResponse},
        404: {"model": ErrorResponse},
        409: {"model": ErrorResponse},
    },
)
def update_service(
    service_id: int, data: ServiceUpdate, db: DbSession, _: AdminUser
) -> ServiceRead:
    """Partial update: pricing, availability (`is_active`) and details."""
    return ServiceRead.model_validate(catalog_service.update_service(db, service_id, data))


@router.delete(
    "/{service_id}",
    response_model=ServiceDeleteResult,
    responses={403: {"model": ErrorResponse}, 404: {"model": ErrorResponse}},
)
def delete_service(service_id: int, db: DbSession, _: AdminUser) -> ServiceDeleteResult:
    """Deletes the service, or deactivates it if it already has bookings."""
    return catalog_service.delete_service(db, service_id)
