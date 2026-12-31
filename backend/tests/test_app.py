import pytest
from alembic import command
from conftest import ALEMBIC, PASSWORD
from fastapi.testclient import TestClient

from app import auth
from app.main import app, create_app
from app.password import set_password


def test_migrations_match_models():
    command.check(ALEMBIC)


def test_data_requires_login(anonymous):
    assert anonymous.get("/api/data").status_code == 401
    assert anonymous.patch("/api/data", json={"revision": 0}).status_code == 401


def test_login_cookie_is_protected_and_logout_closes_session(anonymous):
    response = anonymous.post("/api/session", json={"password": PASSWORD})
    cookie = response.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=strict" in cookie
    token = anonymous.cookies["hub_session"]

    assert anonymous.get("/api/data").status_code == 200
    anonymous.delete("/api/session")
    # Même en rejouant l'ancien cookie, la session est morte.
    replay = TestClient(app, cookies={"hub_session": token})
    assert replay.get("/api/data").status_code == 401


def test_wrong_passwords_are_limited(anonymous):
    for _ in range(auth.MAX_FAILURES):
        assert anonymous.post("/api/session", json={"password": "faux"}).status_code == 403
    assert anonymous.post("/api/session", json={"password": PASSWORD}).status_code == 429


def test_new_password_closes_sessions(client):
    set_password("une autre phrase fictive")
    assert client.get("/api/data").status_code == 401


def test_expired_session_is_refused(client, monkeypatch):
    later = auth.now() + auth.LIFETIME * 2
    monkeypatch.setattr(auth, "now", lambda: later)
    assert client.get("/api/data").status_code == 401


def test_unknown_host_and_unknown_route(client):
    assert client.get("/api/health", headers={"host": "exemple.fr"}).status_code == 400
    assert client.get("/api/inconnu").status_code == 404


@pytest.mark.parametrize("path", ["/%2e%2e/secret.txt", "/..%2fsecret.txt"])
def test_never_serves_files_outside_dist(tmp_path, path):
    (tmp_path / "dist").mkdir()
    (tmp_path / "dist" / "index.html").write_text("interface")
    (tmp_path / "secret.txt").write_text("secret")
    client = TestClient(create_app(tmp_path / "dist"))
    assert client.get("/").text == "interface"
    assert client.get(path).status_code == 404
