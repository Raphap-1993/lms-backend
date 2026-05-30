from typing import Generator

from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import settings


def build_engine_kwargs() -> dict[str, object]:
    """Return explicit SQLAlchemy pool settings for hosted deployments."""
    kwargs: dict[str, object] = {"pool_pre_ping": True}
    backend = make_url(settings.database_url).get_backend_name()
    if backend == "sqlite":
        return kwargs

    kwargs.update(
        {
            "pool_use_lifo": True,
            "pool_reset_on_return": "rollback",
            "pool_size": max(1, int(settings.database_pool_size)),
            "max_overflow": max(0, int(settings.database_max_overflow)),
            "pool_timeout": max(1, int(settings.database_pool_timeout_seconds)),
            "pool_recycle": max(30, int(settings.database_pool_recycle_seconds)),
        }
    )
    return kwargs


engine = create_engine(settings.database_url, **build_engine_kwargs())

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
