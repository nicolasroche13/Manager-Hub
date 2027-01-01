# Manager Hub

Application personnelle de management de proximité : tâches, engagements, notes, collaborateurs,
objectifs, compétences, formations et organisation de l'équipe.

React, TypeScript et Tailwind côté interface. FastAPI et SQLite côté serveur.

## Développer sur le PC

Sur le PC de développement, avec des données fictives. Il faut Python 3.11 ou plus, Node.js 22 ou plus, et `make`.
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

## Brancher un agent

Crée une clé dans **Réglages > Accès des agents**, avec seulement les droits nécessaires.
Le mode d'emploi est dans [docs/API.md](docs/API.md).

## Du PC au VPS

```
PC (développement) -> pull request -> main -> étiquette vX.Y.Z -> version publiée -> VPS
```

GitHub est la seule source. Rien ne se modifie sur le VPS, et GitHub n'a aucun accès au VPS :
c'est le VPS qui vient chercher la dernière version publiée, toutes les dix minutes.

**Première installation**, sur le VPS Ubuntu, une fois le DNS pointé vers lui :

```bash
curl -fsSLo install.sh https://raw.githubusercontent.com/nicolasroche13/Manager-Hub/main/deploy/install.sh
sudo bash install.sh hub.exemple.fr
```

Si Caddy tourne déjà sur le VPS, directement ou dans Docker, il est utilisé. Le script n'y touche pas :
il affiche le bloc à ajouter au Caddyfile.

**Publier une version**, depuis `main` sur le PC :

```bash
make release v=0.3.1
```

Si les contrôles échouent, rien n'est publié. Si la nouvelle version ne démarre pas sur le VPS,
la précédente est remise en service avec la base d'avant la mise à jour.

| Sur le VPS | Effet |
|---|---|
| `sudo manager-hub status` | Version, dernier échec, dernière sauvegarde |
| `sudo manager-hub update` | Met à jour tout de suite |
| `sudo manager-hub backup` | Sauvegarde immédiate (automatique chaque nuit, 30 gardées) |
| `sudo manager-hub restore <fichier>` | Remet une sauvegarde de `/srv/manager-hub/data/backups` |
| `sudo manager-hub password` | Change le mot de passe |
| `sudo manager-hub logs` | Affiche le journal |

**Serveur partagé avec d'autres applications.** Trois fichiers facultatifs dans `/opt/manager-hub`, jamais
remplacés par une mise à jour :

- `compose.yaml` : configuration propre au serveur. L'image attend le port 8765, l'utilisateur 10001,
  un volume sur `/srv/data` et les variables `HUB_*` de `deploy/compose.yaml`.
- `approved-versions` : lignes `vX.Y.Z <commit complet>`. Les autres versions sont ignorées.
- `github-token` : nécessaire si le dépôt est privé. Jeton GitHub « fine-grained », limité à ce dépôt, avec
  la seule permission `Contents: Read-only`. Propriétaire root, droits 600. À remplacer avant son expiration.

`install.sh` ne gère que le dépôt public.

Les sauvegardes restent sur le VPS : copie-les aussi ailleurs, chiffrées.

L'organisation du code et les règles de développement sont dans `AGENTS.md`.
