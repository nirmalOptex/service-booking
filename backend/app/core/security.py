import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Literal

import jwt
from pwdlib import PasswordHash

from app.core.config import settings
from app.core.exceptions import AuthError
from app.models.enums import UserRole

TokenType = Literal["access", "refresh"]

password_hasher = PasswordHash.recommended()  # Argon2id


def hash_password(password: str) -> str:
    return password_hasher.hash(password)


def verify_password(password: str, hashed: str) -> bool:
    return password_hasher.verify(password, hashed)


@dataclass(frozen=True)
class TokenPayload:
    user_id: int
    role: UserRole
    type: TokenType
    jti: str
    expires_at: datetime


def _create_token(
    user_id: int, role: UserRole, token_type: TokenType, ttl: timedelta
) -> tuple[str, TokenPayload]:
    now = datetime.now(UTC)
    payload = TokenPayload(
        user_id=user_id, role=role, type=token_type, jti=uuid.uuid4().hex, expires_at=now + ttl
    )
    claims = {
        "sub": str(user_id),
        "role": role.value,
        "type": token_type,
        "jti": payload.jti,
        "iat": now,
        "exp": payload.expires_at,
    }
    token = jwt.encode(claims, settings.jwt_secret, algorithm=settings.jwt_algorithm)
    return token, payload


def create_access_token(user_id: int, role: UserRole) -> str:
    token, _ = _create_token(
        user_id, role, "access", timedelta(minutes=settings.access_token_ttl_minutes)
    )
    return token


def create_refresh_token(user_id: int, role: UserRole) -> tuple[str, TokenPayload]:
    return _create_token(user_id, role, "refresh", timedelta(days=settings.refresh_token_ttl_days))


def decode_token(token: str, expected_type: TokenType) -> TokenPayload:
    try:
        claims = jwt.decode(
            token,
            settings.jwt_secret,
            algorithms=[settings.jwt_algorithm],
            options={"require": ["sub", "exp", "type", "jti"]},
        )
    except jwt.ExpiredSignatureError as exc:
        raise AuthError("Token has expired.") from exc
    except jwt.InvalidTokenError as exc:
        raise AuthError("Invalid token.") from exc

    if claims.get("type") != expected_type:
        raise AuthError("Invalid token type.")
    try:
        return TokenPayload(
            user_id=int(claims["sub"]),
            role=UserRole(claims["role"]),
            type=claims["type"],
            jti=claims["jti"],
            expires_at=datetime.fromtimestamp(claims["exp"], UTC),
        )
    except (KeyError, ValueError) as exc:
        raise AuthError("Invalid token.") from exc
