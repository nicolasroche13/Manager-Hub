from alembic import context

from app import models  # noqa: F401  (déclare les tables)
from app.db import Base, engine

with engine.connect() as connection:
    context.configure(
        connection=connection,
        target_metadata=Base.metadata,
        render_as_batch=True,  # SQLite ne sait pas modifier une colonne sans recréer la table.
    )
    with context.begin_transaction():
        context.run_migrations()
