# Consignes pour les agents de développement

Lis `README.md`, puis `src/lib/types.ts` et `src/lib/store.ts` avant toute modification.

## État du projet

Phase 1 : maquette frontend à valider. **Ne crée pas de backend tant que Nico n'a pas validé la maquette.**

## Règles

- Interface en français, avec tutoiement. Code en anglais, commentaires en français.
- Les pages ne touchent jamais à `localStorage` : passe par `store.ts`.
- Un nouveau champ se déclare dans `types.ts`, `seed.ts` et `describe()` de `forms.tsx`.
- Couleurs : uniquement les variables de `index.css`. Vérifie les thèmes clair et sombre.
- Toute zone cliquable mesure au moins 44 px sur téléphone.
- Données fictives uniquement, dans le code comme dans les tests.
- N'ajoute aucune dépendance ni fonctionnalité sans demander.
- Hors périmètre : Microsoft 365, IA, réunions, ticketing, notation automatique, fonctions SaaS.

## Avant de dire « terminé »

`npm run build` doit réussir. Vérifie la page modifiée à 390 px et à 1440 px de large.
Une demande = une petite modification = un commit.

## Suite prévue, après validation

1. API FastAPI et SQLite reprenant `types.ts`, avec migrations et tests.
2. Connexion par compte avant toute donnée réelle ou mise en ligne.
3. Remplacement de l'intérieur de `store.ts` par des appels à l'API, sans toucher aux pages.
4. Docker Compose, sauvegardes, export et suppression par collaborateur.
