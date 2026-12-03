# Ember operations runbook

PostgreSQL is the only database engine. Every doctor installation must have its own Vercel project, database, credentials, backup set, and operator. Keep local development, tests, demo, Preview, and Production isolated from one another.

## Environment configuration

Use `DATABASE_URL` as the direct PostgreSQL connection for Prisma migrations and administration. Use `DATABASE_URL_POOLED` for Vercel application traffic. Both must use TLS for remote connections. Local development and tests use direct connections to local databases. `DATABASE_URL_DEMO` must identify a separate fictional-data database.

For Vercel, configure protected variables separately by environment. Preview must receive only its synthetic database credentials and a Preview-specific `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL`. Never attach the Production database resource to Preview or reuse Production auth secrets. Check environment-wide and branch-specific overrides. Preview auth requires `BETTER_AUTH_URL` to exactly match the Preview hostname or its stable alias.

## Database setup and migration

1. Create a new PostgreSQL database for each environment and clinic. Keep Preview synthetic and separate from Production.
2. Run `npm run db:generate`, then `npm run db:migrate` for local development. Review SQL changes in `prisma/migrations`.
3. Apply reviewed migrations with `npm run db:deploy`. This command requires a direct URL and a separate pooled URL. It refuses Vercel Preview and permits remote migration only in Vercel Production or an explicitly opted-in external release job.
4. Confirm `prisma migrate status --config prisma.config.ts` before application traffic uses the changed schema.
5. Production account creation remains a release blocker: public sign-up is disabled and no reviewed remote provisioning workflow exists. Do not insert Better Auth rows ad hoc or temporarily enable public registration.

For local tests, `npm test` accepts only a loopback database named `ember_m5_*`, applies migrations, and runs PostgreSQL-backed tests. `npm run test:e2e` creates a unique run-owned `ember_m5_e2e_*` database and drops it after the run. Demo commands use only `DATABASE_URL_DEMO` and marker-verified fictional records.

## Vercel Preview release procedure

1. Confirm the Preview project and environment are the intended ones. Inspect variable scopes and database-resource scopes before changing them.
2. Attach or configure a separate synthetic PostgreSQL database for Preview. Confirm the Production database is not available to Preview.
3. Set Preview `DATABASE_URL` (direct), `DATABASE_URL_POOLED` (runtime), `BETTER_AUTH_URL` (exact Preview origin), `BETTER_AUTH_SECRET` (Preview-only), and `PHONE_DEFAULT_REGION`.
4. Apply migrations using the direct URL from an approved non-Preview release job or the supported provider workflow. The application runtime uses the pooled URL.
5. Deploy a Preview build and verify its resolved hostname, unauthenticated route protection, synthetic sign-in and sign-out, session persistence, dashboard data, and patient/appointment/waiting-room workflows.
6. Verify the Preview database and credentials are distinct from Production. Do not invoke Production commands, modify Production variables, or connect a Production domain during Preview validation.

## Backup and recovery

Managed backup coverage, recovery windows, and billing depend on the database plan. Confirm them with the owner before relying on them. A separate encrypted backup process should use the direct URL and place the encrypted result off-provider. Keep decryption keys out of Vercel and source control; never persist plaintext dumps on developer or build machines.

Example backup and restore commands are in [the PostgreSQL deployment runbook](vercel-postgres-deployment.md). Restore into a new database, then verify Prisma migration state, table counts, foreign keys, constraints, user/account data, and representative application queries before any approved connection switch. Never restore over the source database.

## Current validation report

See [m5-readiness-report.md](m5-readiness-report.md) for the latest local and Preview evidence, test results, and unresolved blockers. Local PostgreSQL success does not count as Preview or off-provider recovery validation.
