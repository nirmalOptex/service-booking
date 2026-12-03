from collections.abc import Iterator

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import NullPool

from app.core.config import settings

engine = (
    create_engine(settings.database_url, poolclass=NullPool)
    if settings.db_null_pool
    else create_engine(settings.database_url, pool_pre_ping=True, pool_size=10, max_overflow=20)
)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db() -> Iterator[Session]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
