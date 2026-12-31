from __future__ import annotations

from collections.abc import Generator

from sqlalchemy import create_engine, event, inspect
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import settings


class Base(DeclarativeBase):
    pass


_is_sqlite = settings.database_url.startswith("sqlite")

engine = create_engine(
    settings.database_url,
    connect_args={"check_same_thread": False} if _is_sqlite else {},
    pool_pre_ping=True,
    future=True,
)


@event.listens_for(engine, "connect")
def _set_sqlite_pragma(dbapi_connection, _record):  # pragma: no cover - trivial
    if _is_sqlite:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.close()


SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    from app import models  # noqa: F401 - ensure models are registered

    # A fresh SQLite file can leave one table behind when a create_all() run
    # hits a stale index; retrying completes the schema without touching data.
    for _ in range(3):
        try:
            Base.metadata.create_all(bind=engine)
        except OperationalError as exc:
            # Existing databases can already contain the same indexes from an
            # earlier partial migration; they are valid at this point.
            if "already exists" not in str(exc).lower():
                raise
        inspector = inspect(engine)
        if all(inspector.has_table(table.name) for table in Base.metadata.sorted_tables):
            return