from typing import Annotated

from fastapi import APIRouter, Query

from app.api.deps import AdminUser, DbSession, Pagination
from app.models import UserRole
from app.schemas.common import Page
from app.schemas.user import UserRead
from app.services import user_service

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("", response_model=Page[UserRead])
def list_users(
    db: DbSession,
    _: AdminUser,
    pagination: Pagination,
    q: Annotated[str | None, Query(max_length=100)] = None,
    role: UserRole | None = None,
) -> Page[UserRead]:
    users, total = user_service.list_users(db, pagination, q=q, role=role)
    return Page.build([UserRead.model_validate(u) for u in users], total, pagination)
