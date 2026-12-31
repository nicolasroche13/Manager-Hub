"""Lecture de toutes les données et écriture groupée.

L'interface envoie d'un bloc ce qui a changé. Tout est enregistré, ou rien :
supprimer une fiche et ses notes ne peut pas s'arrêter à mi-chemin.
"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import JSON, delete, func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import models, schemas
from app.auth import require_login
from app.db import get_db

router = APIRouter(prefix="/data", tags=["data"], dependencies=[Depends(require_login)])

# Les tables citées par d'autres viennent en premier : on écrit dans cet ordre et on
# supprime dans l'ordre inverse, pour que les clés étrangères soient toujours respectées.
TABLES = {
    "people": models.Person,
    "objectives": models.Objective,
    "tasks": models.Task,
    "commitments": models.Commitment,
    "skills": models.Skill,
    "ratings": models.Rating,
    "trainings": models.Training,
    "areas": models.Area,
    "notes": models.Note,
    "leaves": models.Leave,
}


SCHEMAS: dict[str, type[schemas.Schema]] = {
    "people": schemas.Person,
    "objectives": schemas.Objective,
    "tasks": schemas.Task,
    "commitments": schemas.Commitment,
    "skills": schemas.Skill,
    "ratings": schemas.Rating,
    "trainings": schemas.Training,
    "areas": schemas.Area,
    "notes": schemas.Note,
    "leaves": schemas.Leave,
}


def to_columns(item: schemas.Schema, model) -> dict:
    """Valeurs Python pour les colonnes simples, JSON pour les listes imbriquées."""
    values, encoded = item.model_dump(), item.model_dump(mode="json")
    is_json = {c.key for c in model.__table__.columns if isinstance(c.type, JSON)}
    return {key: encoded[key] if key in is_json else value for key, value in values.items()}


def save_items(db: Session, name: str, items: list) -> None:
    """Crée ou met à jour des éléments d'un même type, sans valider la transaction."""
    model = TABLES[name]
    position = db.scalar(select(func.max(model.position))) or 0
    for item in items:
        row = db.get(model, item.id)
        if row is None:
            position += 1
            row = model(id=item.id, position=position)
            db.add(row)
        for key, value in to_columns(item, model).items():
            setattr(row, key, value)
    db.flush()


def check_lists(db: Session) -> None:
    """Les listes de personnes n'ont pas de clé étrangère : on les vérifie ici."""
    known = set(db.scalars(select(models.Person.id)))
    for column in (models.Objective.person_ids, models.Area.other_ids):
        for ids in db.scalars(select(column)):
            if not known.issuperset(ids):
                raise HTTPException(422, "Un élément cite un collaborateur inexistant")


@router.get("")
def read(db: Session = Depends(get_db)) -> schemas.Snapshot:
    workspace = db.get_one(models.Workspace, 1)
    content = {
        name: db.scalars(select(model).order_by(model.position)).all()
        for name, model in TABLES.items()
    }
    collections = schemas.Collections.model_validate(content)
    data = schemas.Data(settings=workspace, **dict(collections))
    return schemas.Snapshot(revision=workspace.revision, data=data)


@router.get("/revision")
def read_revision(db: Session = Depends(get_db)) -> schemas.Revision:
    """Permet à l'écran de savoir, à moindre coût, si quelque chose a changé."""
    return schemas.Revision(revision=db.get_one(models.Workspace, 1).revision)


@router.patch("")
def write(changes: schemas.Changes, db: Session = Depends(get_db)) -> schemas.Revision:
    if unknown := changes.remove.keys() - TABLES.keys():
        raise HTTPException(422, f"Collection inconnue : {', '.join(sorted(unknown))}")

    # Première écriture : prend le verrou et vérifie que personne n'est passé avant.
    values = changes.settings.model_dump() if changes.settings else {}
    result = db.execute(
        update(models.Workspace)
        .where(models.Workspace.id == 1, models.Workspace.revision == changes.revision)
        .values(revision=changes.revision + 1, **values)
    )
    if result.rowcount == 0:
        raise HTTPException(409, "Les données ont changé sur un autre appareil")

    try:
        for name in TABLES:
            save_items(db, name, getattr(changes.upsert, name))
        for name, model in reversed(TABLES.items()):
            if ids := changes.remove.get(name):
                db.execute(delete(model).where(model.id.in_(ids)))
    except IntegrityError as error:
        raise HTTPException(422, "Un élément cite une fiche inexistante") from error
    check_lists(db)
    db.commit()
    return schemas.Revision(revision=changes.revision + 1)
