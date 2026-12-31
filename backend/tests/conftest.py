"""Base temporaire, créée par les vraies migrations et vidée avant chaque test."""

import os
import tempfile
from pathlib import Path

# À définir avant tout import de l'application.
os.environ["HUB_DB_PATH"] = os.path.join(tempfile.mkdtemp(), "test.db")
os.environ["HUB_ALLOWED_HOSTS"] = "testserver"
os.environ["HUB_HTTPS"] = "false"

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import update

from app import auth
from app.db import Base, engine
from app.main import app
from app.models import Workspace
from app.password import set_password

PASSWORD = "phrase de test fictive"
ALEMBIC = Config(Path(__file__).parents[1] / "alembic.ini")
command.upgrade(ALEMBIC, "head")


@pytest.fixture
def anonymous():
    with engine.begin() as connection:
        for table in reversed(Base.metadata.sorted_tables):
            if table.name != "workspace":
                connection.execute(table.delete())
        connection.execute(update(Workspace).values(revision=0, theme="system", budget=False))
    auth.failures.clear()
    set_password(PASSWORD)
    return TestClient(app)


@pytest.fixture
def client(anonymous):
    assert anonymous.post("/api/session", json={"password": PASSWORD}).status_code == 204
    return anonymous
