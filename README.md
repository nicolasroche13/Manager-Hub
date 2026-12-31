# Manager Hub, maquette interactive

Maquette frontend de l'application, avec des données fictives. Aucun backend, aucune connexion externe.
**N'y saisis pas d'informations réelles sur ton équipe** : tout reste en clair dans le navigateur.

## Lancer

Il faut Node.js 22 ou plus récent.

```bash
npm ci
npm run dev        # http://127.0.0.1:5173
```

Pour tester l'installation en PWA (menu du navigateur, « Installer ») :

```bash
npm run build && npm run preview   # http://127.0.0.1:4173
```

`npm run build:single` produit `dist-single/index.html`, toute l'application dans un seul fichier.

## Parcours à tester

1. **Tâches** : coche « Valider le planning d'astreinte ». La prochaine occurrence apparaît dans « À venir ».
2. **Engagements** : reporte un engagement, puis ouvre son historique.
3. **Collaborateurs** : ouvre une fiche et ajoute une note d'échange. Elle apparaît aussi dans Notes.
4. **Compétences** : clique sur une case, change le niveau, observe l'évolution. Essaie « À renforcer ».
5. **Organisation** : donne un suppléant à « Messagerie ». L'alerte se met à jour.
6. **Recherche** : `Ctrl K`, puis « formation yanis ».
7. **Réglages** : active le budget, exporte, efface tout, puis réimporte.

## Organisation du code

| Dossier | Rôle |
|---|---|
| `src/lib/types.ts` | Modèle de données, base des futures tables |
| `src/lib/store.ts` | Seul endroit qui lit et écrit les données |
| `src/lib/seed.ts` | Données fictives |
| `src/components/forms.tsx` | Un formulaire unique, chaque type décrit ses champs |
| `src/components/ui/` | Composants de base, aux conventions shadcn/ui (Radix, Tailwind) |
| `src/pages/` | Une page par module |

Les composants de `ui/` ont été écrits à la main : le registre shadcn/ui n'était pas accessible.
`components.json` est en place pour ajouter des composants officiels avec `npx shadcn@latest add`.

## Choix de conception

- **Une note d'échange est une note.** L'historique d'un collaborateur est la liste des notes liées à sa fiche.
- **Tâche ou engagement ?** Une tâche, c'est ce que je fais. Un engagement, c'est ce que quelqu'un attend.
- **Un seul tableau de bord.** Les autres pages sont des listes de travail.
- **Aucune moyenne ni classement par personne.** La couverture se lit par compétence.
- **Fragile** : un périmètre que moins de deux personnes peuvent couvrir.
- **À renforcer** : moins de personnes au niveau 3 ou plus que le nombre souhaité.
