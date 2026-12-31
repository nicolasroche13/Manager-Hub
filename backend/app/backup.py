"""Copie cohérente de la base, même pendant l'utilisation : make backup.

Garde les 30 dernières. Les copies faites avant une mise à jour ne sont pas comptées.
"""

import sqlite3
from contextlib import closing
from datetime import datetime

from app.config import settings

KEPT = 30


def main() -> None:
    source = settings.database_file
    if not source.is_file():
        raise SystemExit(f"Aucune base à sauvegarder : {source}")
    folder = source.parent / "backups"
    folder.mkdir(exist_ok=True)
    target = folder / f"{source.stem}-{datetime.now():%Y%m%d-%H%M%S}.db"
    with closing(sqlite3.connect(source)) as src, closing(sqlite3.connect(target)) as dst:
        src.backup(dst)
    target.chmod(0o600)
    for old in sorted(folder.glob(f"{source.stem}-*.db"))[:-KEPT]:
        old.unlink()
    print(f"Sauvegarde créée : {target}")


if __name__ == "__main__":
    main()
