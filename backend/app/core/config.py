from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application configuration, loaded from environment variables (and `.env` in dev)."""

    model_config = SettingsConfigDict(env_file=(".env", "../.env"), extra="ignore")

    app_name: str = "Service Booking API"
    environment: str = "development"
    log_level: str = "INFO"
    api_prefix: str = "/api/v1"

    database_url: str = "postgresql+psycopg://booking:booking@localhost:5434/booking"

    jwt_secret: str = Field(min_length=32)
    jwt_algorithm: str = "HS256"
    access_token_ttl_minutes: int = 15
    refresh_token_ttl_days: int = 7
    refresh_cookie_name: str = "refresh_token"
    refresh_cookie_secure: bool = False

    cors_origins: list[str] = ["http://localhost:5173", "http://localhost:8080"]

    cancellation_cutoff_hours: int = 2
    max_booking_days_ahead: int = 90

    seed_admin_email: str = "admin@example.com"
    seed_admin_password: str = "Admin@12345"
    seed_customer_email: str = "customer@example.com"
    seed_customer_password: str = "Customer@12345"

    @property
    def is_production(self) -> bool:
        return self.environment == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
