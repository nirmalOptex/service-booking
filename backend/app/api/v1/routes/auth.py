from typing import Annotated

from fastapi import APIRouter, Cookie, Response, status

from app.api.deps import CurrentUser, DbSession
from app.core.config import settings
from app.core.exceptions import AuthError
from app.schemas.common import ErrorResponse
from app.schemas.user import TokenResponse, UserLogin, UserRead, UserRegister
from app.services import auth_service

router = APIRouter(prefix="/auth", tags=["Authentication"])

REFRESH_COOKIE_PATH = f"{settings.api_prefix}/auth"
RefreshCookie = Annotated[str | None, Cookie(alias=settings.refresh_cookie_name)]


def _set_refresh_cookie(response: Response, token: str) -> None:
    # httpOnly: not readable by JS (XSS can't steal it); path-scoped to the auth routes.
    response.set_cookie(
        key=settings.refresh_cookie_name,
        value=token,
        max_age=settings.refresh_token_ttl_days * 24 * 3600,
        httponly=True,
        secure=settings.refresh_cookie_secure,
        samesite="lax",
        path=REFRESH_COOKIE_PATH,
    )


def _token_response(response: Response, user, access: str, refresh: str) -> TokenResponse:
    _set_refresh_cookie(response, refresh)
    return TokenResponse(
        access_token=access,
        expires_in=settings.access_token_ttl_minutes * 60,
        user=UserRead.model_validate(user),
    )


@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    responses={409: {"model": ErrorResponse, "description": "Email already registered"}},
)
def register(data: UserRegister, response: Response, db: DbSession) -> TokenResponse:
    """Create a customer account and sign the user in."""
    user = auth_service.register_user(db, data)
    access, refresh = auth_service.issue_tokens(db, user)
    return _token_response(response, user, access, refresh)


@router.post(
    "/login",
    response_model=TokenResponse,
    responses={401: {"model": ErrorResponse, "description": "Invalid credentials"}},
)
def login(data: UserLogin, response: Response, db: DbSession) -> TokenResponse:
    """Returns a short-lived access token; the refresh token is set as an httpOnly cookie."""
    user = auth_service.authenticate(db, data.email, data.password)
    access, refresh = auth_service.issue_tokens(db, user)
    return _token_response(response, user, access, refresh)


@router.post(
    "/refresh",
    response_model=TokenResponse,
    responses={401: {"model": ErrorResponse}},
)
def refresh(
    response: Response, db: DbSession, refresh_token: RefreshCookie = None
) -> TokenResponse:
    """Rotate the refresh-token cookie and return a new access token."""
    if not refresh_token:
        raise AuthError("Missing refresh token.")
    user, access, new_refresh = auth_service.rotate_refresh_token(db, refresh_token)
    return _token_response(response, user, access, new_refresh)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(response: Response, db: DbSession, refresh_token: RefreshCookie = None) -> Response:
    if refresh_token:
        auth_service.revoke_refresh_token(db, refresh_token)
    response.status_code = status.HTTP_204_NO_CONTENT
    response.delete_cookie(settings.refresh_cookie_name, path=REFRESH_COOKIE_PATH)
    return response


@router.get("/me", response_model=UserRead, responses={401: {"model": ErrorResponse}})
def me(user: CurrentUser) -> UserRead:
    return UserRead.model_validate(user)
