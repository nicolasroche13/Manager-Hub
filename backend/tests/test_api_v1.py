from datetime import timedelta

import pytest
from fastapi.testclient import TestClient

from app import api_v1, auth
from app.main import app


class Agent:
    """Un agent n'a que sa clé, pas la session de l'écran."""

    def __init__(self, client, scopes, **options):
        body = {"name": "Agent", "scopes": scopes, **options}
        response = client.post("/api/tokens", json=body)
        assert response.status_code == 201, response.text
        self.token = response.json()
        self.http = TestClient(app, headers={"Authorization": f"Bearer {self.token['token']}"})

    def __call__(self, method, path="", status=200, **options):
        response = self.http.request(method, f"/api/v1{path}", **options)
        assert response.status_code == status, response.text
        return response.json()


ALL = dict.fromkeys(api_v1.DEFAULTS, "write")


def test_defaults_are_complete_for_every_type(client):
    agent = Agent(client, ALL)
    person = agent("POST", "/people", 201, json={"name": "Alice Exemple"})
    skill = agent("POST", "/skills", 201, json={"name": "Intune", "group": "Poste"})
    minimal = {
        "objectives": {"title": "Objectif"},
        "tasks": {"title": "Tâche"},
        "commitments": {"title": "Promesse", "kind": "promise"},
        "ratings": {"personId": person["id"], "skillId": skill["id"], "level": 3},
        "trainings": {"title": "Formation", "personId": person["id"]},
        "areas": {"name": "Périmètre"},
        "notes": {"text": "Note"},
        "leaves": {"personId": person["id"], "kind": "rest", "startOn": "2027-01-04"},
    }
    for name, body in minimal.items():
        agent("POST", f"/{name}", 201, json=body)
    assert set(minimal) | {"people", "skills"} == set(ALL)
    # Tout ce qu'écrit un agent reste lisible par l'écran.
    data = client.get("/api/data").json()["data"]
    assert all(len(data[name]) == 1 for name in ALL)


def test_a_key_is_required_and_the_screen_cookie_is_not_enough(client):
    assert client.get("/api/v1/tasks").status_code == 401
    for header in ("Bearer mhub_faux", "Bearer ", "Basic abc"):
        assert client.get("/api/v1", headers={"Authorization": header}).status_code == 401


def test_a_key_cannot_manage_keys_or_read_the_screen_api(client):
    agent = Agent(client, ALL)
    for path in ("/api/tokens", "/api/data"):
        assert agent.http.get(path).status_code == 401


def test_rights_are_limited_to_what_was_granted(client):
    agent = Agent(client, {"tasks": "write", "people": "read"})
    agent("GET", "/people")
    agent("POST", "/people", 403, json={"name": "X"})
    agent("GET", "/notes", 403)
    agent("GET", "/sessions", 404)
    assert set(agent("GET")["collections"]) == {"tasks", "people"}


def test_nothing_can_be_deleted(client):
    agent = Agent(client, ALL)
    task = agent("POST", "/tasks", 201, json={"title": "Tâche"})
    assert agent.http.delete(f"/api/v1/tasks/{task['id']}").status_code == 405


def test_revoked_and_expired_keys_stop_working(client, monkeypatch):
    revoked, expiring = Agent(client, ALL), Agent(client, ALL, days=1)
    client.delete(f"/api/tokens/{revoked.token['id']}")
    revoked("GET", "", 401)
    expiring("GET")
    later = auth.now() + timedelta(days=2)
    monkeypatch.setattr("app.tokens.now", lambda: later)
    expiring("GET", "", 401)


def test_the_key_itself_is_never_shown_again(client):
    agent = Agent(client, ALL)
    listing = client.get("/api/tokens").text
    assert agent.token["token"] not in listing
    assert "hash" not in listing.lower()


def test_update_changes_only_sent_fields_and_warns_the_screen(client):
    agent = Agent(client, ALL)
    task = agent("POST", "/tasks", 201, json={"title": "Tâche", "tags": ["urgent"]})
    before = client.get("/api/data/revision").json()["revision"]
    changed = agent("PATCH", f"/tasks/{task['id']}", json={"priority": "high"})
    assert changed == {**task, "priority": "high"}
    assert client.get("/api/data/revision").json()["revision"] == before + 1


@pytest.mark.parametrize(
    "body", [{"priority": "max"}, {"inconnu": 1}, {"personId": "absent"}, {"id": "autre"}]
)
def test_invalid_update_changes_nothing(client, body):
    agent = Agent(client, ALL)
    task = agent("POST", "/tasks", 201, json={"title": "Tâche"})
    revision = client.get("/api/data/revision").json()
    agent("PATCH", f"/tasks/{task['id']}", 422, json=body)
    assert agent("GET", f"/tasks/{task['id']}") == task
    assert client.get("/api/data/revision").json() == revision


def test_same_id_twice_does_not_create_a_duplicate(client):
    agent = Agent(client, ALL)
    agent("POST", "/tasks", 201, json={"id": "mail-42", "title": "Tâche"})
    agent("POST", "/tasks", 409, json={"id": "mail-42", "title": "Tâche"})
    assert len(agent("GET", "/tasks")) == 1


def test_finishing_a_recurring_task_creates_the_next_one(client, monkeypatch):
    monkeypatch.setattr(api_v1, "today", lambda: api_v1.date(2027, 1, 31))
    agent = Agent(client, ALL)
    body = {"title": "Bilan", "due": "2027-01-31", "repeat": "monthly", "subtasks": ["Étape"]}
    task = agent("POST", "/tasks", 201, json=body)
    done = agent("PATCH", f"/tasks/{task['id']}", json={"status": "done"})
    assert (done["doneOn"], done["repeat"]) == ("2027-01-31", "none")
    [following] = agent("GET", "/tasks?status=todo")
    assert (following["due"], following["repeat"]) == ("2027-02-28", "monthly")
    agent("PATCH", f"/tasks/{task['id']}", json={"notes": "Fini"})
    assert len(agent("GET", "/tasks")) == 2


def test_filters(client):
    agent = Agent(client, ALL)
    for title, due, tags in (("A", "2027-01-10", ["x"]), ("B", "2027-02-10", []), ("C", "", [])):
        agent("POST", "/tasks", 201, json={"title": title, "due": due, "tags": tags})
    titles = lambda query: [t["title"] for t in agent("GET", f"/tasks?{query}")]  # noqa: E731
    assert titles("dueBefore=2027-01-31") == ["A"]
    assert titles("dueAfter=2027-01-31") == ["B"]
    assert titles("tags=x") == ["A"]
    agent("GET", "/tasks?dueBefore=demain", 422)
    agent("GET", "/tasks?inconnu=1", 422)


def test_append_to_a_list(client):
    agent = Agent(client, ALL)
    person = agent("POST", "/people", 201, json={"name": "Alice", "topics": ["Premier"]})
    result = agent("POST", f"/people/{person['id']}/topics", 201, json={"text": "Second"})
    assert [t["text"] for t in result["topics"]] == ["Premier", "Second"]
    goal = agent("POST", "/objectives", 201, json={"title": "Objectif"})
    path = f"/objectives/{goal['id']}/updates"
    assert agent("POST", path, 201, json={"progress": 40, "text": "Point"})["progress"] == 40
    agent("POST", f"/people/{person['id']}/scope", 404, json={"text": "x"})


def test_overlapping_leave_is_refused(client):
    agent = Agent(client, ALL)
    person = agent("POST", "/people", 201, json={"name": "Alice"})
    body = {"personId": person["id"], "kind": "rest", "startOn": "2027-01-04"}
    agent("POST", "/leaves", 201, json={**body, "endOn": "2027-01-06"})
    agent("POST", "/leaves", 409, json={**body, "startOn": "2027-01-06"})
