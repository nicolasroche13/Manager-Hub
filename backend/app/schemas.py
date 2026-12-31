"""Formats échangés avec l'interface. Miroir de frontend/src/lib/types.ts."""

from datetime import date, timedelta
from typing import Annotated, Literal

from pydantic import (
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    PlainSerializer,
    StringConstraints,
    model_validator,
)
from pydantic.alias_generators import to_camel

Id = Annotated[str, StringConstraints(pattern=r"^[A-Za-z0-9_-]{1,40}$")]
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300)]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
Short = Annotated[str, StringConstraints(max_length=120)]
Label = Annotated[str, StringConstraints(max_length=60)]
Long = Annotated[str, StringConstraints(max_length=20_000)]
Percent = Annotated[int, Field(ge=0, le=100)]
Photo = Annotated[
    str,
    StringConstraints(max_length=200_000, pattern=r"^(data:image/jpeg;base64,[A-Za-z0-9+/=]+)?$"),
]

# L'interface écrit "" là où la base stocke NULL.
_empty_to_none = BeforeValidator(lambda value: None if value == "" else value)
_none_to_empty = PlainSerializer(lambda value: str(value or ""), when_used="json")
OptionalDate = Annotated[date | None, _empty_to_none, _none_to_empty]
OptionalId = Annotated[Id | None, _empty_to_none, _none_to_empty]


class Schema(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel, populate_by_name=True, from_attributes=True, extra="forbid"
    )


class Step(Schema):
    id: Id
    text: Title
    done: bool


class LogEntry(Schema):
    date: date
    text: Long


class ProgressEntry(LogEntry):
    progress: Percent


class Person(Schema):
    id: Id
    name: Name
    role: Short
    responsibilities: Long
    scope: list[Short] = Field(max_length=50)
    build: Percent
    aspirations: Long
    plan: list[Step] = Field(max_length=100)
    photo: Photo = ""
    # Valeurs par défaut : les exports d'avant la v0.4 n'ont pas ces champs.
    topics: list[Step] = Field(default=[], max_length=100)
    touchpoint_days: int = Field(default=30, ge=0, le=365)
    rest_days: int = Field(default=0, ge=0, le=366)
    leave_days: int = Field(default=25, ge=0, le=366)


class Task(Schema):
    id: Id
    title: Title
    notes: Long
    priority: Literal["high", "normal", "low"]
    category: Label
    due: OptionalDate
    status: Literal["todo", "waiting", "done"]
    repeat: Literal["none", "daily", "weekly", "monthly"]
    subtasks: list[Step] = Field(max_length=100)
    person_id: OptionalId
    objective_id: OptionalId
    done_on: OptionalDate
    tags: list[Label] = Field(default=[], max_length=20)


class Commitment(Schema):
    id: Id
    kind: Literal["request", "promise", "decision"]
    title: Title
    person_id: OptionalId
    contact: Short
    due: OptionalDate
    done: bool
    log: list[LogEntry] = Field(max_length=1000)


class Objective(Schema):
    id: Id
    title: Title
    indicator: Long
    person_ids: list[Id] = Field(max_length=200)
    due: OptionalDate
    progress: Percent
    updates: list[ProgressEntry] = Field(max_length=1000)


class Skill(Schema):
    id: Id
    name: Name
    group: Name
    needed: int = Field(ge=0, le=99)


class Rating(Schema):
    id: Id
    person_id: Id
    skill_id: Id
    level: int = Field(ge=0, le=5)
    date: date


class Training(Schema):
    id: Id
    title: Title
    kind: Literal["course", "certification"]
    person_id: Id
    status: Literal["wished", "planned", "done"]
    date: OptionalDate
    expires: OptionalDate
    cost: int = Field(ge=0, le=10_000_000)


class Area(Schema):
    id: Id
    name: Name
    kind: Literal["build", "run"]
    lead_id: OptionalId
    backup_id: OptionalId
    other_ids: list[Id] = Field(max_length=200)


class Note(Schema):
    id: Id
    text: Long
    category: Label
    date: date
    person_id: OptionalId
    objective_id: OptionalId
    task_id: OptionalId


class Leave(Schema):
    id: Id
    person_id: Id
    kind: Literal["rest", "leave", "other"]
    start_on: date
    end_on: date
    half: bool

    @model_validator(mode="after")
    def check_dates(self):
        if not self.start_on <= self.end_on <= self.start_on + timedelta(days=366):
            raise ValueError("période invalide")
        if self.half and self.start_on != self.end_on:
            raise ValueError("une demi-journée tient sur un seul jour")
        return self


class Preferences(Schema):
    theme: Literal["light", "dark", "system"]
    budget: bool
    budget_total: int = Field(ge=0, le=100_000_000)
    last_review: OptionalDate = None
    rest_since: date = date(2027, 1, 1)


class Collections(Schema):
    people: list[Person] = []
    tasks: list[Task] = []
    commitments: list[Commitment] = []
    objectives: list[Objective] = []
    skills: list[Skill] = []
    ratings: list[Rating] = []
    trainings: list[Training] = []
    areas: list[Area] = []
    notes: list[Note] = []
    leaves: list[Leave] = []


class Data(Collections):
    settings: Preferences


class Snapshot(Schema):
    revision: int
    data: Data


class Changes(Schema):
    """Écritures appliquées ensemble ou pas du tout."""

    # Version des données sur laquelle l'interface s'est appuyée.
    revision: int
    upsert: Collections = Collections()
    remove: dict[str, list[Id]] = {}
    settings: Preferences | None = None


class Revision(Schema):
    revision: int


class Login(Schema):
    password: str = Field(max_length=200)
