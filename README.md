# Manager Hub

Application personnelle de management de proximité : tâches, engagements, notes, collaborateurs,
objectifs, compétences, formations et organisation de l'équipe.

React, TypeScript et Tailwind côté interface. FastAPI et SQLite côté serveur.

## Installer

Il faut Python 3.11 ou plus, Node.js 22 ou plus, et `make`.
Sous Ubuntu : `sudo apt install make python3-venv`.

```bash
make setup      # une seule fois
make password   # choisis ton mot de passe
make start      # http://127.0.0.1:8765
```

Mot de passe oublié : relance `make password`. Tes données sont conservées.

## Au quotidien

| Commande | Effet |
|---|---|
| `make start` | Lance l'application |
| `make backup` | Copie datée de la base dans `data/backups` |
| `make dev` | Mode développement, http://127.0.0.1:5173 |
| `make check` | Style, tests et compilation, à lancer avant chaque commit |
| `make docker` | Lance avec Docker (puis `docker compose exec app python -m app.password`) |

**Restaurer une sauvegarde** : arrête l'application, puis copie le fichier voulu sur `data/hub.db`.

## Protection des données

- La base, les sauvegardes et les exports restent dans `data/`, exclu de git. N'ajoute jamais de vraies données au dépôt.
- L'accès demande un mot de passe. Cinq échecs bloquent les essais pendant cinq minutes.
- La base n'est pas chiffrée : active le chiffrement du disque de la machine.
- Chaque fiche peut être exportée ou supprimée avec tout son historique. Les sauvegardes antérieures gardent les données supprimées : efface-les aussi si besoin.

## Mettre en ligne, plus tard

1. Placer un proxy HTTPS devant `127.0.0.1:8765`.
2. Dans `.env` : `HUB_HTTPS=true` et `HUB_ALLOWED_HOSTS=ton-domaine.fr`.
3. Planifier `make backup` et copier les sauvegardes ailleurs.

Derrière un proxy, la limite d'essais du mot de passe porte sur l'ensemble des visiteurs.

## Versions

Une branche par sujet, une pull request, puis fusion dans `main` quand les contrôles sont verts.
Les versions sont marquées par des étiquettes (`v0.1.0` : maquette, `v0.2.0` : première version complète).

L'organisation du code et les règles de développement sont dans `AGENTS.md`.
