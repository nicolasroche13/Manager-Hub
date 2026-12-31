"""Connexion SQLite et session par requête."""

from collections.abc import Iterator

from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import settings


class Base(DeclarativeBase):
    pass


settings.database_file.parent.mkdir(parents=True, exist_ok=True)
engine = create_engine(
    f"sqlite:///{settings.database_file}", connect_args={"check_same_thread": False}
)


@event.listens_for(engine, "connect")
def configure(connection, _record):
    connection.execute("PRAGMA foreign_keys=ON")
    # Écrase réellement les données supprimées au lieu de seulement libérer l'espace.
    connection.execute("PRAGMA secure_delete=ON")


SessionLocal = sessionmaker(engine, expire_on_commit=False)


def get_db() -> Iterator[Session]:
    with SessionLocal() as session:
        yield session
