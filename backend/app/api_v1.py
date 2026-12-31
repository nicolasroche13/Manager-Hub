"""API pour les agents : /api/v1. Mode d'emploi dans docs/API.md.

Lire, créer et modifier, élément par élément. Aucune suppression : elle reste à l'écran.
"""

import calendar
import secrets
from datetime import date, datetime, timedelta
from typing import Any
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Body, Depends, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from pydantic import ValidationError
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import models, schemas
from app.config import settings
from app.data import SCHEMAS, TABLES, check_lists, save_items
from app.db import get_db
from app.models import ApiToken
from app.tokens import require_token

router = APIRouter(prefix="/v1", tags=["agents"])
Payload = dict[str, Any]

STEPS = {"plan", "topics", "subtasks"}
DATED = {"log", "updates"}

# Valeurs des champs qu'un agent peut omettre à la création.
DEFAULTS: dict[str, Payload] = {
    "people": {
        "role": "", "responsibilities": "", "scope": [], "build": 50, "aspirations": "", "plan": [],
    },
    "objectives": {"indicator": "", "personIds": [], "due": "", "progress": 0, "updates": []},
    "tasks": {
        "notes": "", "priority": "normal", "category": "Équipe", "due": "", "status": "todo",
        "repeat": "none", "subtasks": [], "personId": "", "objectiveId": "", "doneOn": "",
    },
    "commitments": {"personId": "", "contact": "", "due": "", "done": False, "log": []},
    "skills": {"needed": 2},
    "ratings": {},
    "trainings": {"kind": "course", "status": "wished", "date": "", "expires": "", "cost": 0},
    "areas": {"kind": "run", "leadId": "", "backupId": "", "otherIds": []},
    "notes": {"category": "Échange", "personId": "", "objectiveId": "", "taskId": ""},
    "leaves": {"half": False},
}  # fmt: skip


def today() -> date:
    return datetime.now(ZoneInfo(settings.timezone)).date()


def new_id() -> str:
    return secrets.token_hex(8)


def allowed(token: ApiToken, name: str, need: str) -> None:
    if name not in TABLES:
        raise HTTPException(404, f"Type inconnu. Types possibles : {', '.join(TABLES)}")
    right = token.scopes.get(name)
    if right is None or (need == "write" and right != "write"):
        raise HTTPException(403, f"Cette clé n'a pas le droit « {need} » sur « {name} »")


def show(name: str, row) -> Payload:
    item = SCHEMAS[name].model_validate(row).model_dump(mode="json", by_alias=True)
    item.pop("photo", None)  # Lourde et inutile à un agent.
    return item


def find(db: Session, name: str, item_id: str):
    row = db.get(TABLES[name], item_id)
    if row is None:
        raise HTTPException(404, "Élément introuvable")
    return row


def validate(name: str, values: Payload) -> schemas.Schema:
    for key in STEPS & values.keys():
        if isinstance(values[key], list):
            values[key] = [complete(key, entry) for entry in values[key]]
    try:
        return SCHEMAS[name].model_validate(values)
    except ValidationError as error:
        raise RequestValidationError(error.errors(include_context=False)) from error


def complete(key: str, entry: Any) -> Any:
    """Accepte un simple texte ou un objet partiel dans les listes imbriquées."""
    if isinstance(entry, str):
        entry = {"text": entry}
    if not isinstance(entry, dict):
        return entry
    if key in STEPS:
        return {"id": new_id(), "done": False, **entry}
    return {"date": today().isoformat(), "text": "", **entry}


def next_due(due: date, repeat: str) -> date:
    """Même règle que l'interface : la prochaine échéance est toujours après aujourd'hui."""
    day = due.day
    while True:
        if repeat == "monthly":
            year, month = due.year + due.month // 12, due.month % 12 + 1
            due = date(year, month, min(day, calendar.monthrange(year, month)[1]))
            day = due.day
        else:
            due += timedelta(days=1 if repeat == "daily" else 7)
        if due > today():
            return due


def finish_task(before: schemas.Task | None, task: schemas.Task) -> list[schemas.Task]:
    """Date la fin d'une tâche et crée l'occurrence suivante si elle se répète."""
    if task.status != "done":
        return [task.model_copy(update={"done_on": None})]
    if before is not None and before.status == "done":
        return [task]
    done = task.model_copy(update={"done_on": task.done_on or today(), "repeat": "none"})
    if task.repeat == "none":
        return [done]
    following = task.model_copy(
        update={
            "id": new_id(),
            "status": "todo",
            "done_on": None,
            "due": next_due(task.due or today(), task.repeat),
            "subtasks": [s.model_copy(update={"done": False}) for s in task.subtasks],
        }
    )
    return [done, following]


def check_overlap(db: Session, leave: schemas.Leave) -> None:
    other = db.scalar(
        select(models.Leave).where(
            models.Leave.id != leave.id,
            models.Leave.person_id == leave.person_id,
            models.Leave.start_on <= leave.end_on,
            models.Leave.end_on >= leave.start_on,
        )
    )
    if other:
        raise HTTPException(409, f"Déjà une absence du {other.start_on} au {other.end_on}")


def commit(db: Session, name: str, item: schemas.Schema, before: schemas.Schema | None) -> Payload:
    # Le numéro de version avance : l'écran saura que les données ont changé.
    db.execute(update(models.Workspace).values(revision=models.Workspace.revision + 1))
    if name == "leaves":
        check_overlap(db, item)
    items = finish_task(before, item) if name == "tasks" else [item]
    try:
        save_items(db, name, items)
        check_lists(db)
        db.commit()
    except IntegrityError as error:
        raise HTTPException(422, "Un identifiant cité n'existe pas") from error
    return show(name, db.get(TABLES[name], item.id))


@router.get("")
def describe(token: ApiToken = Depends(require_token)) -> Payload:
    """Ce que cette clé permet, avec le format de chaque type de données."""
    return {
        "name": token.name,
        "today": today().isoformat(),
        "collections": {
            name: {"access": right, "schema": SCHEMAS[name].model_json_schema(by_alias=True)}
            for name, right in token.scopes.items()
        },
    }


@router.get("/{name}")
def list_items(
    name: str, request: Request, token: ApiToken = Depends(require_token), db=Depends(get_db)
) -> list[Payload]:
    """Filtres : ?status=todo, ?personId=..., ?dueBefore=2027-01-31, ?dueAfter=..."""
    allowed(token, name, "read")
    model = TABLES[name]
    items = [show(name, row) for row in db.scalars(select(model).order_by(model.position))]
    fields = {f.alias for f in SCHEMAS[name].model_fields.values()}
    for key, wanted in request.query_params.items():
        base = key.removesuffix("Before").removesuffix("After")
        if key in fields:
            items = [i for i in items if matches(i.get(key), wanted)]
        elif base in fields and base != key:
            try:
                limit = date.fromisoformat(wanted).isoformat()
            except ValueError as error:
                raise HTTPException(422, f"{key} attend une date AAAA-MM-JJ") from error
            before = key.endswith("Before")
            items = [
                i for i in items if i[base] and (i[base] <= limit if before else i[base] >= limit)
            ]
        else:
            raise HTTPException(422, f"Filtre inconnu : {key}")
    return items


def matches(value: Any, wanted: str) -> bool:
    if isinstance(value, bool):
        return str(value).lower() == wanted.lower()
    if isinstance(value, list):
        return wanted in value
    return str(value) == wanted


@router.get("/{name}/{item_id}")
def get_item(
    name: str, item_id: str, token: ApiToken = Depends(require_token), db=Depends(get_db)
) -> Payload:
    allowed(token, name, "read")
    return show(name, find(db, name, item_id))


@router.post("/{name}", status_code=201)
def create_item(
    name: str,
    payload: Payload = Body(),
    token: ApiToken = Depends(require_token),
    db=Depends(get_db),
) -> Payload:
    """Un identifiant fourni par l'agent évite un doublon s'il répète son envoi."""
    allowed(token, name, "write")
    values = {"id": new_id(), **DEFAULTS[name], **payload}
    if name in ("notes", "ratings"):
        values.setdefault("date", today().isoformat())
    if name == "leaves":
        values.setdefault("endOn", values.get("startOn"))
    item = validate(name, values)
    if db.get(TABLES[name], item.id):
        raise HTTPException(409, "Cet identifiant existe déjà")
    return commit(db, name, item, None)


@router.patch("/{name}/{item_id}")
def update_item(
    name: str,
    item_id: str,
    payload: Payload = Body(),
    token: ApiToken = Depends(require_token),
    db=Depends(get_db),
) -> Payload:
    """Seuls les champs envoyés changent. Une liste envoyée remplace l'ancienne."""
    allowed(token, name, "write")
    if payload.get("id", item_id) != item_id:
        raise HTTPException(422, "L'identifiant ne peut pas changer")
    before = SCHEMAS[name].model_validate(find(db, name, item_id))
    item = validate(name, {**before.model_dump(mode="json", by_alias=True), **payload})
    return commit(db, name, item, before)


@router.post("/{name}/{item_id}/{field}", status_code=201)
def append(
    name: str,
    item_id: str,
    field: str,
    payload: Payload = Body(),
    token: ApiToken = Depends(require_token),
    db=Depends(get_db),
) -> Payload:
    """Ajoute à une liste sans toucher au reste : topics, plan, subtasks, log ou updates."""
    allowed(token, name, "write")
    if field not in SCHEMAS[name].model_fields or field not in STEPS | DATED:
        raise HTTPException(404, "Cette liste n'existe pas sur ce type de données")
    before = SCHEMAS[name].model_validate(find(db, name, item_id))
    values = before.model_dump(mode="json", by_alias=True)
    if field == "updates":
        payload = {"progress": values["progress"], **payload}
        values["progress"] = payload["progress"]
    values[field] = [*values[field], complete(field, payload)]
    return commit(db, name, validate(name, values), before)
