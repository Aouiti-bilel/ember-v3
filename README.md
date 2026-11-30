# Ember V3

A separate implementation of Ember for one clinic, one doctor, one consultation room, one bed, and one shared cabinet account. The root page preserves the approved Phase 1 Focus dashboard. Phase 2 adds patient, appointment, calendar, clinic-hours, and Waiting Room workflows.

## Development

- `npm run dev` starts the local application.
- `npm run build` checks a production build.
- `npm run lint` runs ESLint.
- `npm test` runs domain and SQLite constraint tests.
- `npm run test:e2e` runs critical Playwright clinic workflows.
- `npm run db:generate` generates Prisma Client.
- `npm run db:migrate` creates/applies local development migrations.

Copy `.env.example` to `.env` before running Prisma commands. The default database is a local SQLite file at `prisma/ember-v3.db`; the phone parsing region defaults to `TN` and can be configured through `PHONE_DEFAULT_REGION`.

## Patient data safety

Authentication has not been implemented yet (planned for Phase 5). Use synthetic data only. Do not enter production patient information or expose this app/database to production users until an approved access-control boundary is in place.
