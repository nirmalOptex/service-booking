from collections.abc import Callable
from typing import Annotated

from fastapi import Depends, Query
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.exceptions import AuthError, ForbiddenError
from app.core.security import decode_token
from app.db.session import get_db
from app.models import User, UserRole
from app.schemas.common import PaginationParams

DbSession = Annotated[Session, Depends(get_db)]

bearer_scheme = HTTPBearer(auto_error=False, description="JWT access token")


def get_current_user(
    db: DbSession,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
) -> User:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise AuthError("Not authenticated.")
    payload = decode_token(credentials.credentials, "access")
    user = db.get(User, payload.user_id)
    if user is None or not user.is_active:
        raise AuthError("User not found or inactive.")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def get_optional_user(
    db: DbSession,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
) -> User | None:
    """For public endpoints that behave differently for admins (e.g. showing inactive
    services). An invalid token is treated as anonymous rather than an error."""
    if credentials is None:
        return None
    try:
        return get_current_user(db, credentials)
    except AuthError:
        return None


OptionalUser = Annotated[User | None, Depends(get_optional_user)]


def require_role(*roles: UserRole) -> Callable[[User], User]:
    def checker(user: CurrentUser) -> User:
        if user.role not in roles:
            raise ForbiddenError("You do not have permission to perform this action.")
        return user

    return checker


AdminUser = Annotated[User, Depends(require_role(UserRole.ADMIN))]
CustomerUser = Annotated[User, Depends(require_role(UserRole.CUSTOMER))]
Pagination = Annotated[PaginationParams, Query()]
