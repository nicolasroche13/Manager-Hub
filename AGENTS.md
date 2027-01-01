# Consignes pour les agents de développement

## Organisation

| Fichier | Rôle |
|---|---|
| `backend/app/models.py` | Tables |
| `backend/app/schemas.py` | Formats de l'API, miroir de `types.ts` |
| `backend/app/data.py` | `GET /api/data` lit tout, `PATCH /api/data` enregistre un lot |
| `backend/app/auth.py` | Mot de passe et sessions |
| `backend/app/api_v1.py` | API des agents, mode d'emploi dans `docs/API.md` |
| `backend/app/tokens.py` | Clés des agents et leurs droits |
| `frontend/src/lib/types.ts` | Modèle de données de l'interface |
| `frontend/src/lib/store.ts` | Seul point d'accès aux données pour les pages |
| `frontend/src/lib/sync.ts` | Envoi des différences, conflits, coupures, connexion |
| `frontend/src/components/forms.tsx` | Formulaire unique, `describe()` liste les champs |
| `frontend/src/components/exchange.tsx` | Sujets à aborder, préparation et trace d'un échange |
| `frontend/src/lib/quick-task.ts` | Lecture d'une tâche écrite en une phrase |
| `frontend/src/lib/leave.ts` | Jours ouvrés, fériés et repos obligatoires |
| `frontend/tests/` | Tests de ces calculs, lancés par `make test` |
| `frontend/src/pages/` | Une page par module |

## Comment les données circulent

Une page appelle `save`, `remove` ou `change`. L'écran change tout de suite. `sync.ts` compare avec la
dernière version enregistrée et envoie la différence avec son numéro de révision. Le serveur applique
tout ou rien. Si la révision est dépassée, il répond 409 et l'interface recharge.

## Ajouter un champ

1. `types.ts`, `seed.ts` et `describe()` dans `forms.tsx`
2. `schemas.py` et `models.py`
3. `make migration m="ajout de ..."`, puis relire la migration. Une colonne obligatoire a besoin d'un `server_default`.
4. `DEFAULTS` dans `api_v1.py` si un agent peut omettre ce champ
5. Un test dans `backend/tests/test_data.py`

## Règles

- Interface en français, avec tutoiement. Code en anglais, commentaires en français.
- **Aucune donnée réelle** dans le code, les tests, les commits ou les messages. N'ouvre jamais `data/` ni `.env`.
- N'affiche pas un prénom seul : utilise `shortName`, plusieurs personnes peuvent porter le même.
- Couleurs : uniquement les variables de `index.css`. Vérifie clair, sombre, 390 px et 1440 px.
- Ne modifie jamais une migration déjà fusionnée dans `main`.
- N'ajoute aucune dépendance ni fonctionnalité sans demander.
- Hors périmètre : Microsoft 365, IA, réunions, ticketing, notation automatique, fonctions SaaS.

## Déploiement

- Le VPS installe la dernière version publiée. Ne publie jamais de version (`make release`) sans l'accord de Nico.
- La production tourne derrière un Caddy partagé, avec sa propre configuration et une liste de versions approuvées. Ne change ni le port 8765, ni l'utilisateur 10001, ni `/srv/data`, ni les variables `HUB_*` sans prévenir Nico.
- Ne mets dans le dépôt aucun détail du serveur : adresses IP, autres sites, ports internes.
- Aucun secret dans le dépôt ni dans les workflows, même si le dépôt est privé.
- Une migration doit fonctionner sur une base déjà remplie.

## Git

- Jamais de commit direct sur `main`. Branche `feat/...` ou `fix/...`, puis pull request.
- Une demande = une petite pull request.
- `make check` doit réussir avant chaque commit. Ne désactive jamais un test pour y arriver.
- Après deux essais ratés, arrête-toi et explique le blocage.
