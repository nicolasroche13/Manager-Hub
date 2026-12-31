"""Clés d'accès des agents : création, liste et révocation. Réservé à la personne connectée."""

import secrets
from datetime import date, timedelta
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import digest, now, require_login
from app.data import TABLES
from app.db import get_db
from app.models import ApiToken
from app.schemas import Name, Schema

PREFIX = "mhub_"
router = APIRouter(prefix="/tokens", tags=["tokens"], dependencies=[Depends(require_login)])


class TokenCreate(Schema):
    name: Name
    # Type de données -> droit. Ce qui n'est pas cité est interdit.
    scopes: dict[str, Literal["read", "write"]] = Field(min_length=1)
    # Durée de validité en jours, vide pour une clé sans fin.
    days: int | None = Field(default=365, ge=1, le=3650)


class TokenOut(Schema):
    id: int
    name: str
    scopes: dict[str, str]
    created_on: date
    expires_on: date | None
    last_used_on: date | None


class TokenCreated(TokenOut):
    # Affichée une seule fois : seule son empreinte est conservée.
    token: str


def to_fields(row: ApiToken) -> dict:
    return {
        "id": row.id,
        "name": row.name,
        "scopes": row.scopes,
        "created_on": row.created_at.date(),
        "expires_on": row.expires_at.date() if row.expires_at else None,
        "last_used_on": row.last_used_at.date() if row.last_used_at else None,
    }


@router.get("")
def list_tokens(db: Session = Depends(get_db)) -> list[TokenOut]:
    return [TokenOut(**to_fields(r)) for r in db.scalars(select(ApiToken).order_by(ApiToken.id))]


@router.post("", status_code=201)
def create_token(payload: TokenCreate, db: Session = Depends(get_db)) -> TokenCreated:
    if unknown := payload.scopes.keys() - TABLES.keys():
        raise HTTPException(422, f"Type de données inconnu : {', '.join(sorted(unknown))}")
    token = PREFIX + secrets.token_urlsafe(32)
    row = ApiToken(
        name=payload.name,
        token_hash=digest(token),
        scopes=payload.scopes,
        created_at=now(),
        expires_at=now() + timedelta(days=payload.days) if payload.days else None,
    )
    db.add(row)
    db.commit()
    return TokenCreated(**to_fields(row), token=token)


@router.delete("/{token_id}", status_code=204)
def revoke_token(token_id: int, db: Session = Depends(get_db)) -> None:
    row = db.get(ApiToken, token_id)
    if row is None:
        raise HTTPException(404, "Clé introuvable")
    db.delete(row)
    db.commit()


def require_token(request: Request, db: Session = Depends(get_db)) -> ApiToken:
    """Clé valide dans l'en-tête Authorization. Le cookie de l'écran n'est pas accepté ici."""
    kind, _, token = request.headers.get("authorization", "").partition(" ")
    row = None
    if kind.lower() == "bearer" and token.startswith(PREFIX):
        row = db.scalar(select(ApiToken).where(ApiToken.token_hash == digest(token.strip())))
    if row is None or (row.expires_at and row.expires_at < now()):
        raise HTTPException(401, "Clé absente, invalide ou expirée", {"WWW-Authenticate": "Bearer"})
    if row.last_used_at is None or now() - row.last_used_at > timedelta(minutes=5):
        row.last_used_at = now()
        db.commit()
    return row
