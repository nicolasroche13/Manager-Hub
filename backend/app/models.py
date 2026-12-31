"""Tables. Toute modification exige une migration (make migration m="...")."""

from datetime import date, datetime

from sqlalchemy import JSON, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


def link(table: str) -> ForeignKey:
    return ForeignKey(f"{table}.id")


class Item:
    """Champs communs. L'identifiant est créé par l'interface."""

    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    position: Mapped[int] = mapped_column(index=True)


class Person(Item, Base):
    __tablename__ = "people"
    name: Mapped[str] = mapped_column(String(120))
    role: Mapped[str] = mapped_column(String(120))
    responsibilities: Mapped[str] = mapped_column(Text)
    scope: Mapped[list] = mapped_column(JSON)
    build: Mapped[int]
    aspirations: Mapped[str] = mapped_column(Text)
    plan: Mapped[list] = mapped_column(JSON)
    photo: Mapped[str] = mapped_column(Text)
    # Sujets à aborder lors du prochain échange.
    topics: Mapped[list] = mapped_column(JSON, server_default="[]")
    # Nombre de jours sans échange avant un rappel, 0 pour aucun rappel.
    touchpoint_days: Mapped[int] = mapped_column(server_default="30")
    # Repos à poser par an, 0 si la personne n'est pas concernée.
    rest_days: Mapped[int] = mapped_column(server_default="0")
    # Congés payés par an.
    leave_days: Mapped[int] = mapped_column(server_default="25")


class Objective(Item, Base):
    __tablename__ = "objectives"
    title: Mapped[str] = mapped_column(String(300))
    indicator: Mapped[str] = mapped_column(Text)
    person_ids: Mapped[list] = mapped_column(JSON)
    due: Mapped[date | None]
    progress: Mapped[int]
    updates: Mapped[list] = mapped_column(JSON)


class Task(Item, Base):
    __tablename__ = "tasks"
    title: Mapped[str] = mapped_column(String(300))
    notes: Mapped[str] = mapped_column(Text)
    priority: Mapped[str] = mapped_column(String(20))
    category: Mapped[str] = mapped_column(String(60))
    due: Mapped[date | None]
    status: Mapped[str] = mapped_column(String(20))
    repeat: Mapped[str] = mapped_column(String(20))
    subtasks: Mapped[list] = mapped_column(JSON)
    person_id: Mapped[str | None] = mapped_column(link("people"))
    objective_id: Mapped[str | None] = mapped_column(link("objectives"))
    done_on: Mapped[date | None]
    tags: Mapped[list] = mapped_column(JSON, server_default="[]")


class Commitment(Item, Base):
    __tablename__ = "commitments"
    kind: Mapped[str] = mapped_column(String(20))
    title: Mapped[str] = mapped_column(String(300))
    person_id: Mapped[str | None] = mapped_column(link("people"))
    contact: Mapped[str] = mapped_column(String(120))
    due: Mapped[date | None]
    done: Mapped[bool]
    log: Mapped[list] = mapped_column(JSON)


class Skill(Item, Base):
    __tablename__ = "skills"
    name: Mapped[str] = mapped_column(String(120))
    group: Mapped[str] = mapped_column(String(120))
    needed: Mapped[int]


class Rating(Item, Base):
    __tablename__ = "ratings"
    person_id: Mapped[str] = mapped_column(link("people"))
    skill_id: Mapped[str] = mapped_column(link("skills"))
    level: Mapped[int]
    date: Mapped[date]


class Training(Item, Base):
    __tablename__ = "trainings"
    title: Mapped[str] = mapped_column(String(300))
    kind: Mapped[str] = mapped_column(String(20))
    person_id: Mapped[str] = mapped_column(link("people"))
    status: Mapped[str] = mapped_column(String(20))
    date: Mapped[date | None]
    expires: Mapped[date | None]
    cost: Mapped[int]


class Area(Item, Base):
    __tablename__ = "areas"
    name: Mapped[str] = mapped_column(String(200))
    kind: Mapped[str] = mapped_column(String(20))
    lead_id: Mapped[str | None] = mapped_column(link("people"))
    backup_id: Mapped[str | None] = mapped_column(link("people"))
    other_ids: Mapped[list] = mapped_column(JSON)


class Note(Item, Base):
    __tablename__ = "notes"
    text: Mapped[str] = mapped_column(Text)
    category: Mapped[str] = mapped_column(String(60))
    date: Mapped[date]
    person_id: Mapped[str | None] = mapped_column(link("people"))
    objective_id: Mapped[str | None] = mapped_column(link("objectives"))
    task_id: Mapped[str | None] = mapped_column(link("tasks"))


class Leave(Item, Base):
    """Absence : dates et nature seulement, jamais le motif."""

    __tablename__ = "leaves"
    person_id: Mapped[str] = mapped_column(link("people"), index=True)
    kind: Mapped[str] = mapped_column(String(20))
    start_on: Mapped[date]
    end_on: Mapped[date]
    half: Mapped[bool]


class Workspace(Base):
    """Ligne unique : réglages, mot de passe et numéro de version des données."""

    __tablename__ = "workspace"
    id: Mapped[int] = mapped_column(primary_key=True)
    revision: Mapped[int]
    password_hash: Mapped[str] = mapped_column(String(300))
    theme: Mapped[str] = mapped_column(String(20))
    budget: Mapped[bool]
    budget_total: Mapped[int]
    last_review: Mapped[date | None]
    # Premier mois du suivi des repos : rien n'est réclamé avant.
    rest_since: Mapped[date] = mapped_column(server_default="2027-01-01")


class LoginSession(Base):
    __tablename__ = "sessions"
    # Empreinte du jeton : la base seule ne permet pas de se connecter.
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    expires_at: Mapped[datetime]


class ApiToken(Base):
    """Clé d'un agent. Seule son empreinte est conservée."""

    __tablename__ = "api_tokens"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    scopes: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[datetime]
    expires_at: Mapped[datetime | None]
    last_used_at: Mapped[datetime | None]
