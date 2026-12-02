from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models import User, UserRole
from app.schemas.common import PaginationParams


def list_users(
    db: Session, params: PaginationParams, q: str | None = None, role: UserRole | None = None
) -> tuple[list[User], int]:
    stmt = select(User)
    if q:
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(or_(User.email.ilike(pattern), User.full_name.ilike(pattern)))
    if role:
        stmt = stmt.where(User.role == role)

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    users = db.scalars(
        stmt.order_by(User.created_at.desc(), User.id.desc())
        .offset(params.offset)
        .limit(params.size)
    ).all()
    return list(users), total
