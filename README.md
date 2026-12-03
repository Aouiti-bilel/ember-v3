# Ember V3

A separate implementation of Ember for one clinic, one doctor, one consultation room, one bed, and one shared cabinet account. PostgreSQL is the only supported database for local development, tests, demo, Preview, and production installations.

## Local development

Install PostgreSQL and create `ember_v3_dev` and `ember_v3_demo` databases. Copy `.env.example` to `.env` and set PostgreSQL credentials plus a unique `BETTER_AUTH_SECRET` of at least 32 characters. Keep development, test, and demo databases separate.

- `npm run db:generate` generates the single Prisma Client.
- `npm run db:migrate` creates/applies local development migrations.
- `npm run dev` starts the application against `DATABASE_URL`.
- `npm run lint`, `npx tsc --noEmit`, and `npm test` run the static and PostgreSQL-backed checks. `npm test` requires a dedicated loopback database named `ember_m5_*`; it applies migrations before running.
- `npm run test:e2e` creates a uniquely named local PostgreSQL database, applies migrations and synthetic fixtures, runs Playwright, and drops that run-owned database.
- `npm run build` checks a production build. A PostgreSQL URL must be configured during Prisma generation.

For local commands, `DATABASE_URL` is the direct PostgreSQL connection. On Vercel, set `DATABASE_URL` to the direct connection and `DATABASE_URL_POOLED` to the pooled runtime connection.

## Fictional demo

Set `DATABASE_URL_DEMO` to the separate local `ember_v3_demo` PostgreSQL database. Run `npm run demo:seed`, then `npm run dev:demo` (http://localhost:3102 by default; set `DEMO_PORT` to change it). The seeder creates only reserved fictional records and a demo account; credentials are saved to the ignored local file `prisma/ember-v3-demo.credentials.json`.

Run `npm run demo:reset` to remove only marker-verified demo records and credentials. It does not drop the database or remove unrelated records.

## Operations and data

See [the operations runbook](docs/operations/README.md) for Preview isolation, migrations, deployment boundaries, backups, and recovery. Use synthetic records for validation. Do not enter real patient information until the clinic deployment, backup, and access controls are approved.
