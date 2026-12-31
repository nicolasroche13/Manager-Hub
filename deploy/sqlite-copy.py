#!/usr/bin/env python3
"""Copie cohérente d'une base SQLite, ou contrôle d'une copie avec --check."""

import os
import sqlite3
import sys
from contextlib import closing
from pathlib import Path


def open_readonly(path: str) -> sqlite3.Connection:
    return sqlite3.connect(f"{Path(path).resolve().as_uri()}?mode=ro", uri=True)


def check(connection: sqlite3.Connection) -> None:
    if connection.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
        raise SystemExit("Base SQLite endommagée")


def main() -> None:
    os.umask(0o077)
    if sys.argv[1] == "--check":
        with closing(open_readonly(sys.argv[2])) as db:
            check(db)
        return
    source, target = sys.argv[1:3]
    if Path(target).exists():
        raise SystemExit(f"{target} existe déjà, rien n'est écrasé")
    with closing(open_readonly(source)) as src, closing(sqlite3.connect(target)) as dst:
        src.backup(dst)
        check(dst)


if __name__ == "__main__":
    main()
