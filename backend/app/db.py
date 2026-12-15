from contextlib import contextmanager

from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import DATABASE_URL

# pre_ping: Neon suspends idle compute, which drops pooled connections.
engine = create_engine(DATABASE_URL, pool_pre_ping=True, pool_size=5, max_overflow=5)
SessionLocal = sessionmaker(engine, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def set_rls(db: Session, role: str, uid: str) -> None:
    """Tells Postgres who is asking, so row-level security can limit analysts to their own creators."""
    db.info["rls"] = (role, uid)
    _apply_rls(db, None, db.connection())


@event.listens_for(Session, "after_begin")
def _apply_rls(session: Session, _transaction, connection) -> None:
    # Transaction-local (is_local=true): safe with Neon's pooler, and re-applied after every commit.
    if rls := session.info.get("rls"):
        connection.execute(text("select set_config('app.role', :r, true), set_config('app.uid', :u, true)"), {"r": rls[0], "u": rls[1]})


def get_db():
    with SessionLocal() as db:
        yield db


__all__ = ["Base", "Session", "engine", "get_db"]


@contextmanager
def elevated(db: Session):
    """Lets server code look past row-level security for one check (duplicates), then restores the caller's limits.

    Only yes/no answers may leave a block that uses this.
    """
    before = db.info.get("rls")
    set_rls(db, "system", "system")
    try:
        yield
    finally:
        if before:
            set_rls(db, *before)
        else:
            db.info.pop("rls", None)
