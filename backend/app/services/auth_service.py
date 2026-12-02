import logging
from datetime import UTC, datetime

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.exceptions import AuthError, ConflictError
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.models import RefreshToken, User, UserRole
from app.schemas.user import UserRegister

logger = logging.getLogger(__name__)


def register_user(db: Session, data: UserRegister) -> User:
    if db.scalar(select(User.id).where(User.email == data.email)):
        raise ConflictError("An account with this email already exists.")
    # Public registration always creates customers; admins are provisioned separately.
    user = User(
        email=data.email,
        full_name=data.full_name,
        hashed_password=hash_password(data.password),
        role=UserRole.CUSTOMER,
    )
    db.add(user)
    db.commit()
    logger.info("Registered user id=%s", user.id)
    return user


def authenticate(db: Session, email: str, password: str) -> User:
    user = db.scalar(select(User).where(User.email == email))
    # Same error for unknown email and wrong password to avoid account enumeration.
    if user is None or not verify_password(password, user.hashed_password):
        raise AuthError("Invalid email or password.")
    if not user.is_active:
        raise AuthError("This account has been deactivated.")
    return user


def issue_tokens(db: Session, user: User) -> tuple[str, str]:
    """Create an access token and a persisted refresh token. Commits the session."""
    access_token = create_access_token(user.id, user.role)
    refresh_token, payload = create_refresh_token(user.id, user.role)
    db.add(RefreshToken(user_id=user.id, jti=payload.jti, expires_at=payload.expires_at))
    db.commit()
    return access_token, refresh_token


def rotate_refresh_token(db: Session, token: str) -> tuple[User, str, str]:
    """Exchange a valid refresh token for a new access/refresh pair (rotation).

    Presenting an already-revoked token means it was stolen or replayed, so every
    active session of that user is revoked.
    """
    payload = decode_token(token, "refresh")
    stored = db.scalar(
        select(RefreshToken).where(RefreshToken.jti == payload.jti).with_for_update()
    )
    if stored is None:
        raise AuthError("Invalid refresh token.")

    now = datetime.now(UTC)
    if stored.revoked_at is not None:
        revoke_all_for_user(db, stored.user_id)
        db.commit()
        logger.warning("Refresh token reuse detected for user id=%s", stored.user_id)
        raise AuthError("Refresh token has been revoked.")

    user = db.get(User, stored.user_id)
    if user is None or not user.is_active:
        raise AuthError("Invalid refresh token.")

    access_token = create_access_token(user.id, user.role)
    new_refresh, new_payload = create_refresh_token(user.id, user.role)
    stored.revoked_at = now
    stored.replaced_by_jti = new_payload.jti
    db.add(RefreshToken(user_id=user.id, jti=new_payload.jti, expires_at=new_payload.expires_at))
    db.commit()
    return user, access_token, new_refresh


def revoke_refresh_token(db: Session, token: str) -> None:
    try:
        payload = decode_token(token, "refresh")
    except AuthError:
        return
    db.execute(
        update(RefreshToken)
        .where(RefreshToken.jti == payload.jti, RefreshToken.revoked_at.is_(None))
        .values(revoked_at=datetime.now(UTC))
    )
    db.commit()


def revoke_all_for_user(db: Session, user_id: int) -> None:
    db.execute(
        update(RefreshToken)
        .where(RefreshToken.user_id == user_id, RefreshToken.revoked_at.is_(None))
        .values(revoked_at=datetime.now(UTC))
    )
