import pytest

PERSON = {
    "id": "p1", "name": "Alice Exemple", "role": "", "responsibilities": "", "scope": ["Intune"],
    "build": 40, "aspirations": "", "photo": "",
    "plan": [{"id": "1", "text": "Étape", "done": False}],
    "topics": [{"id": "1", "text": "Sujet", "done": True}],
    "touchpointDays": 14, "restDays": 22, "leaveDays": 27,
}  # fmt: skip
NOTE = {
    "id": "n1", "text": "Échange", "category": "Échange", "date": "2026-01-05",
    "personId": "p1", "objectiveId": "", "taskId": "",
}  # fmt: skip
OBJECTIVE = {
    "id": "o1", "title": "Objectif", "indicator": "", "personIds": ["p1"], "due": "",
    "progress": 20, "updates": [{"date": "2026-01-05", "progress": 20, "text": ""}],
}  # fmt: skip


LEAVE = {
    "id": "l1", "personId": "p1", "kind": "rest", "startOn": "2027-01-04", "endOn": "2027-01-05",
    "half": False,
}  # fmt: skip


def patch(client, revision, status=200, **body):
    response = client.patch("/api/data", json={"revision": revision, **body})
    assert response.status_code == status, response.text
    return response.json()


def read(client):
    return client.get("/api/data").json()


def test_what_is_written_is_read_back_unchanged(client):
    # La note arrive avant la fiche qu'elle cite : l'ordre est libre dans un envoi.
    items = {"notes": [NOTE], "people": [PERSON], "objectives": [OBJECTIVE], "leaves": [LEAVE]}
    assert patch(client, 0, upsert=items) == {"revision": 1}
    snapshot = read(client)
    assert snapshot["revision"] == 1
    for name, value in items.items():
        assert snapshot["data"][name] == value


def test_update_keeps_order(client):
    people = [{**PERSON, "id": i, "name": i} for i in ("c", "a", "b")]
    patch(client, 0, upsert={"people": people})
    patch(client, 1, upsert={"people": [{**people[0], "name": "modifié"}]})
    assert [p["name"] for p in read(client)["data"]["people"]] == ["modifié", "a", "b"]


def test_stale_revision_is_refused_and_changes_nothing(client):
    patch(client, 0, upsert={"people": [PERSON]})
    patch(client, 0, 409, upsert={"people": [{**PERSON, "name": "Écrasé"}]})
    assert read(client)["data"]["people"] == [PERSON]


@pytest.mark.parametrize(
    "body",
    [
        {"upsert": {"notes": [{**NOTE, "personId": "absent"}]}},
        {"upsert": {"objectives": [{**OBJECTIVE, "personIds": ["absent"]}]}},
        {"remove": {"people": ["p1"]}},  # Une note cite encore la fiche.
        {"remove": {"sessions": ["x"]}},
    ],
)
def test_broken_links_are_refused_as_a_whole(client, body):
    patch(client, 0, upsert={"people": [PERSON], "notes": [NOTE]})
    before = read(client)
    patch(client, 1, 422, **body)
    assert read(client) == before


@pytest.mark.parametrize(
    "change",
    [{"name": " "}, {"build": 101}, {"photo": "https://exemple.fr/x.jpg"}, {"id": "a b"}, {"x": 1}],
)
def test_invalid_person_is_refused(client, change):
    patch(client, 0, 422, upsert={"people": [{**PERSON, **change}]})


def test_person_and_history_are_removed_together(client):
    patch(client, 0, upsert={"people": [PERSON], "notes": [NOTE]})
    patch(client, 1, remove={"people": ["p1"], "notes": ["n1"]})
    data = read(client)["data"]
    assert data["people"] == data["notes"] == []


def test_settings_are_saved(client):
    wanted = {"theme": "dark", "budget": True, "budgetTotal": 5000, "lastReview": "2026-01-09"}
    wanted["restSince"] = "2027-03-01"
    patch(client, 0, settings=wanted)
    assert read(client)["data"]["settings"] == wanted


def test_data_from_before_v0_4_is_accepted(client):
    added = {"topics", "touchpointDays", "restDays", "leaveDays"}
    old = {k: v for k, v in PERSON.items() if k not in added}
    patch(client, 0, upsert={"people": [old]})
    person = read(client)["data"]["people"][0]
    assert person["topics"] == []
    assert person["touchpointDays"] == 30
    assert (person["restDays"], person["leaveDays"]) == (0, 25)


@pytest.mark.parametrize(
    "change",
    [{"endOn": "2027-01-03"}, {"half": True}, {"endOn": "2030-01-01"}, {"kind": "maladie"}],
)
def test_invalid_leave_is_refused(client, change):
    patch(client, 0, 422, upsert={"people": [PERSON], "leaves": [{**LEAVE, **change}]})
