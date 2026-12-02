"""Business logic for the service catalog (named `catalog` to avoid confusion with the
`services/` layer itself)."""

import logging

from sqlalchemy import exists, func, or_, select
from sqlalchemy.orm import Session

from app.core.exceptions import ConflictError, NotFoundError
from app.models import Booking, Service
from app.schemas.common import PaginationParams
from app.schemas.service import (
    ServiceCreate,
    ServiceDeleteResult,
    ServiceFilters,
    ServiceSort,
    ServiceUpdate,
)

logger = logging.getLogger(__name__)

SORT_COLUMNS = {
    ServiceSort.NAME: Service.name.asc(),
    ServiceSort.NAME_DESC: Service.name.desc(),
    ServiceSort.PRICE: Service.price.asc(),
    ServiceSort.PRICE_DESC: Service.price.desc(),
    ServiceSort.NEWEST: Service.created_at.desc(),
    ServiceSort.OLDEST: Service.created_at.asc(),
}


def list_services(
    db: Session, filters: ServiceFilters, params: PaginationParams
) -> tuple[list[Service], int]:
    stmt = select(Service)
    if filters.is_active is not None:
        stmt = stmt.where(Service.is_active.is_(filters.is_active))
    if filters.q:
        pattern = f"%{filters.q.strip()}%"
        stmt = stmt.where(or_(Service.name.ilike(pattern), Service.description.ilike(pattern)))
    if filters.category:
        stmt = stmt.where(func.lower(Service.category) == filters.category.strip().lower())
    if filters.min_price is not None:
        stmt = stmt.where(Service.price >= filters.min_price)
    if filters.max_price is not None:
        stmt = stmt.where(Service.price <= filters.max_price)

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    items = db.scalars(
        stmt.order_by(SORT_COLUMNS[filters.sort], Service.id)
        .offset(params.offset)
        .limit(params.size)
    ).all()
    return list(items), total


def list_categories(db: Session, active_only: bool = True) -> list[str]:
    stmt = select(Service.category).distinct().order_by(Service.category)
    if active_only:
        stmt = stmt.where(Service.is_active.is_(True))
    return list(db.scalars(stmt).all())


def get_service(db: Session, service_id: int, include_inactive: bool = False) -> Service:
    service = db.get(Service, service_id)
    if service is None or (not service.is_active and not include_inactive):
        raise NotFoundError("Service not found.")
    return service


def _ensure_unique_name(db: Session, name: str, exclude_id: int | None = None) -> None:
    stmt = select(Service.id).where(func.lower(Service.name) == name.lower())
    if exclude_id is not None:
        stmt = stmt.where(Service.id != exclude_id)
    if db.scalar(stmt):
        raise ConflictError("A service with this name already exists.")


def create_service(db: Session, data: ServiceCreate) -> Service:
    _ensure_unique_name(db, data.name)
    service = Service(**data.model_dump())
    db.add(service)
    db.commit()
    logger.info("Created service id=%s name=%s", service.id, service.name)
    return service


def update_service(db: Session, service_id: int, data: ServiceUpdate) -> Service:
    service = get_service(db, service_id, include_inactive=True)
    changes = data.model_dump(exclude_unset=True)
    if "name" in changes:
        _ensure_unique_name(db, changes["name"], exclude_id=service_id)
    for field, value in changes.items():
        setattr(service, field, value)
    db.commit()
    db.refresh(service)
    logger.info("Updated service id=%s fields=%s", service_id, sorted(changes))
    return service


def delete_service(db: Session, service_id: int) -> ServiceDeleteResult:
    """Hard-delete a service with no bookings; otherwise deactivate it so booking
    history stays intact (bookings reference services with ON DELETE RESTRICT)."""
    service = get_service(db, service_id, include_inactive=True)
    has_bookings = db.scalar(select(exists().where(Booking.service_id == service_id)))
    if has_bookings:
        service.is_active = False
        db.commit()
        logger.info("Deactivated service id=%s (has bookings)", service_id)
        return ServiceDeleteResult(
            id=service_id,
            deleted=False,
            deactivated=True,
            message="Service has bookings, so it was deactivated instead of deleted.",
        )
    db.delete(service)
    db.commit()
    logger.info("Deleted service id=%s", service_id)
    return ServiceDeleteResult(
        id=service_id, deleted=True, deactivated=False, message="Service deleted."
    )
