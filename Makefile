PY := $(CURDIR)/.venv/bin/python

.PHONY: setup password dev start check lint test format build migrate migration backup docker release

setup: ## Installe tout, une seule fois
	python3 -m venv .venv
	$(PY) -m pip install -q -r backend/requirements-dev.txt
	cd frontend && npm ci
	test -f .env || cp .env.example .env
	$(MAKE) migrate

password: migrate ## Définit ou remplace le mot de passe
	cd backend && $(PY) -m app.password

start: migrate build ## Utilisation normale : http://127.0.0.1:8765
	cd backend && $(PY) -m uvicorn app.main:app --host 127.0.0.1 --port 8765

dev: migrate ## Développement, avec rechargement : http://127.0.0.1:5173
	@$(MAKE) -j2 _api _web

.PHONY: _api _web
_api:
	cd backend && $(PY) -m uvicorn app.main:app --reload --reload-dir app --host 127.0.0.1 --port 8765
_web:
	cd frontend && npm run dev

check: lint test build ## Obligatoire avant chaque commit

lint:
	cd backend && $(PY) -m ruff check . && $(PY) -m ruff format --check .

test:
	cd backend && $(PY) -m pytest -q
	cd frontend && npm test --silent

format:
	cd backend && $(PY) -m ruff check --fix . && $(PY) -m ruff format .

build:
	cd frontend && npm run build

migrate:
	cd backend && $(PY) -m alembic upgrade head

migration: ## Exemple : make migration m="ajout colonne x"
	cd backend && $(PY) -m alembic revision --autogenerate -m "$(m)"

backup: ## Copie datée dans data/backups
	cd backend && $(PY) -m app.backup

release: ## Publie une version, installée ensuite par le VPS : make release v=0.3.0
	@echo "$(v)" | grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+$$' || { echo "Exemple : make release v=0.3.0"; exit 1; }
	@test "$$(git branch --show-current)" = main || { echo "Reviens sur main : git switch main"; exit 1; }
	@test -z "$$(git status --porcelain)" || { echo "Des fichiers ne sont pas enregistrés dans git."; exit 1; }
	git pull --ff-only
	@test "$$(git rev-parse HEAD)" = "$$(git rev-parse origin/main)" || { echo "Envoie d'abord main sur GitHub."; exit 1; }
	git tag "v$(v)"
	git push origin "v$(v)"

docker:
	UID=$$(id -u) GID=$$(id -g) docker compose up --build -d
