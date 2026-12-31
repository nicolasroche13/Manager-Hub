"""Définit ou remplace le mot de passe et ferme toutes les sessions : make password."""

from getpass import getpass

from sqlalchemy import delete

from app.auth import hash_password
from app.db import SessionLocal
from app.models import LoginSession, Workspace

MINIMUM = 12


def set_password(password: str) -> None:
    with SessionLocal() as db:
        db.get_one(Workspace, 1).password_hash = hash_password(password)
        db.execute(delete(LoginSession))
        db.commit()


def main() -> None:
    password = getpass(f"Nouveau mot de passe ({MINIMUM} caractères minimum) : ")
    if len(password) < MINIMUM:
        raise SystemExit("Trop court, rien n'a changé.")
    if getpass("Encore une fois : ") != password:
        raise SystemExit("Les deux saisies diffèrent, rien n'a changé.")
    set_password(password)
    print("Mot de passe enregistré.")


if __name__ == "__main__":
    main()
