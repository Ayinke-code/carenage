# ⚓ Carénage

[![CI](https://github.com/Ayinke-code/carenage/actions/workflows/ci.yml/badge.svg)](https://github.com/Ayinke-code/carenage/actions/workflows/ci.yml)

Plateforme web de réservation de créneaux de carénage : un armateur trouve un chantier naval adapté à son navire et demande un créneau, le chantier accepte ou refuse.

**Le point fort du projet : des réservations fiables même quand plusieurs personnes agissent au même moment**, vérifiées par des tests automatisés sur un vrai PostgreSQL.

## Captures

| Recherche (armateur) | Décision (chantier) |
|---|---|
| ![Recherche d'un chantier compatible](docs/captures/recherche.png) | ![Demandes reçues, dont une déjà traitée dans un autre onglet](docs/captures/demandes-chantier.png) |

![Suivi des demandes par l'administrateur](docs/captures/administration.png)

## Fonctionnalités

- **Armateur** : enregistre ses navires, recherche un chantier par port, demande un créneau et suit ses demandes. Seuls les docks compatibles avec la longueur et le tirant d'eau sont proposés.
- **Chantier** : accepte ou refuse les demandes. Accepter refuse automatiquement les autres demandes du même créneau.
- **Administrateur** : suit toutes les demandes, filtrées par statut.

## Technologies

Next.js 16 (App Router, Server Actions) · React 19 · TypeScript · Prisma 6 · PostgreSQL 16 · Tailwind CSS · Vitest · Playwright · GitHub Actions

## Installation

Prérequis : Node.js 22.12 ou plus récent, et Docker.

```bash
cp .env.example .env
docker compose up -d
npm install
npx prisma generate
npx prisma migrate deploy
npx prisma db seed
npm run dev
```

Ouvrir http://localhost:3000. Mot de passe des comptes de démonstration : `carenage123`.

| Rôle | Email |
|---|---|
| Armateur | armateur@carenage.test |
| Chantier | chantier@carenage.test |
| Administrateur | admin@carenage.test |

Ces comptes servent uniquement en local. Pour une mise en ligne, changez `SESSION_SECRET` et supprimez-les.

## Architecture

```text
app/          pages et Server Actions : lisent le formulaire, vérifient le rôle
lib/
  rules.ts    règles métier pures (dimensions, dates)
  bookings.ts réservation : transactions et verrous
  session.ts  session par jeton JWT signé, dans un cookie httpOnly
prisma/       schéma, migrations SQL, données de démonstration
tests/        tests unitaires, d'intégration et de parcours (e2e)
```

### Gérer les accès concurrents

Deux personnes peuvent agir sur le même créneau à la même seconde. Trois protections se complètent :

1. **Transaction** : toutes les étapes réussissent, ou aucune.
2. **Verrou** (`SELECT … FOR UPDATE`) : la seconde personne attend la fin de la première, puis l'application relit l'état à jour avant de décider.
3. **Index uniques partiels** dans PostgreSQL : une seule demande acceptée par créneau, une seule demande active par navire et par créneau, même en cas d'erreur dans le code.

## Tests

```bash
npm test                          # règles métier et réservation (Vitest)
npx playwright install chromium   # une seule fois
npm run test:e2e                  # parcours dans un vrai navigateur (Playwright)
```

PostgreSQL doit être lancé. Les tests utilisent une base séparée, `carenage_test` : les données locales ne sont pas touchées.

Les tests de concurrence rejouent 20 fois chaque situation, par exemple 8 demandes identiques simultanées, ou une acceptation et un refus au même moment.

## Ma contribution

Projet individuel : modélisation de la base, développement, tests et documentation. Des outils d'IA m'ont aidée à écrire une partie du code et des tests.

## Améliorations prévues

- Création et modification des créneaux par le chantier
- Inscription et annulation d'une demande
- Limite du nombre de tentatives de connexion
- Notification par e-mail lors d'une décision
