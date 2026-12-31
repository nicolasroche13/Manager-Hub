"""Un seul compte, protégé par mot de passe. Session dans un cookie illisible par JavaScript."""

import hashlib
import hmac
import secrets
import time
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response
from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_db
from app.models import LoginSession, Workspace
from app.schemas import Login

COOKIE = "hub_session"
LIFETIME = timedelta(days=14)
MAX_FAILURES, WINDOW = 5, 300  # 5 échecs par tranche de 5 minutes et par adresse.

router = APIRouter(prefix="/session", tags=["session"])
failures: dict[str, list[float]] = {}


def now() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)


def digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def hash_password(password: str, salt: bytes | None = None) -> str:
    salt = salt or secrets.token_bytes(16)
    key = hashlib.scrypt(password.encode(), salt=salt, n=2**15, r=8, p=3, maxmem=2**26)
    return f"{salt.hex()}${key.hex()}"


def verify_password(password: str, stored: str) -> bool:
    salt = bytes.fromhex(stored.split("$")[0])
    return hmac.compare_digest(hash_password(password, salt), stored)


def require_login(hub_session: str = Cookie(""), db: Session = Depends(get_db)) -> None:
    session = db.get(LoginSession, digest(hub_session)) if hub_session else None
    if session is None or session.expires_at < now():
        raise HTTPException(401, "Connexion requise")


@router.post("", status_code=204)
def login(payload: Login, request: Request, db: Session = Depends(get_db)) -> Response:
    address = request.client.host if request.client else ""
    recent = [t for t in failures.get(address, []) if t > time.monotonic() - WINDOW]
    if len(recent) >= MAX_FAILURES:
        raise HTTPException(429, "Trop d'essais. Réessaie dans quelques minutes.")

    stored = db.get_one(Workspace, 1).password_hash
    if not stored:
        raise HTTPException(503, "Aucun mot de passe défini. Lance « make password ».")
    if not verify_password(payload.password, stored):
        failures[address] = [*recent, time.monotonic()]
        raise HTTPException(403, "Mot de passe incorrect")

    failures.pop(address, None)
    token = secrets.token_urlsafe(32)
    db.execute(delete(LoginSession).where(LoginSession.expires_at < now()))
    db.add(LoginSession(token_hash=digest(token), expires_at=now() + LIFETIME))
    db.commit()
    response = Response(status_code=204)
    response.set_cookie(
        COOKIE,
        token,
        max_age=int(LIFETIME.total_seconds()),
        httponly=True,
        samesite="strict",
        secure=settings.https,
    )
    return response


@router.delete("", status_code=204)
def logout(hub_session: str = Cookie(""), db: Session = Depends(get_db)) -> Response:
    db.execute(delete(LoginSession).where(LoginSession.token_hash == digest(hub_session)))
    db.commit()
    response = Response(status_code=204)
    response.delete_cookie(COOKIE, httponly=True, samesite="strict", secure=settings.https)
    return response
