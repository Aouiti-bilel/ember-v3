# PostgreSQL and Vercel deployment procedure

Each doctor installation uses an independent Vercel project and PostgreSQL database. Preview and Production use separate database credentials, auth secrets, and origins. This procedure covers configuration; it does not authorize Production deployment or account provisioning.

## Connection variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Direct PostgreSQL connection for Prisma migrations and administration. |
| `DATABASE_URL_POOLED` | Pooled PostgreSQL connection for Vercel application traffic. |
| `BETTER_AUTH_URL` | Exact HTTPS origin for the deployment environment. |
| `BETTER_AUTH_SECRET` | Unique secret for that environment, at least 32 characters. |
| `PHONE_DEFAULT_REGION` | Region used for phone parsing. |

Set all variables in protected Vercel configuration. Remote database connections must use TLS. Do not copy Production values into Preview. Do not log URLs or secrets.

## Preview validation

1. Inspect the Vercel project and confirm the target deployment is Preview.
2. Attach a separate synthetic PostgreSQL database to Preview only. Remove Preview scope from any Production database resource and inspect branch overrides.
3. Set the direct and pooled connection variables, Preview origin, Preview-only auth secret, and phone region.
4. Apply the reviewed PostgreSQL migration history using the direct connection. `npm run db:deploy` refuses to run in Vercel Preview; use a supported external release job with explicit remote-migration opt-in or the provider's migration workflow.
5. Deploy Preview, then verify TLS connections, migration status, protected routes, sign-in/out, database-backed session behavior, dashboard, and clinic workflows using synthetic fixtures.
6. Record the Preview URL, deployment identifier, database identity (without credentials), migration result, and workflow results in the M5 readiness report.

## Migration and Production controls

Review migrations under `prisma/migrations`. Test on a fresh disposable PostgreSQL database before release. `npm run db:deploy` requires both connection URLs, TLS for remote connections, and rejects Vercel Preview. It permits remote migration only from a Vercel Production release job or an external release job with `EMBER_ALLOW_REMOTE_MIGRATION=1`.

Production deployments, database provisioning, Production credentials, domains, and Production account bootstrap require separate authorization. A Production release must have an approved account-provisioning flow, recovery plan, and clinic owner sign-off. Prefer forward migrations and fixes. For recovery, restore into a new database and validate it before any approved connection switch.

## Backups and restore

### Proposed independent backup design

This is an operating design, not a configured service. The clinic owner must approve the destination, expected cost, retention, and recovery objectives before provisioning. Keep backups separate from the application provider and its administrative account.

- Run one scheduled backup each day from a dedicated operator-controlled host or runner, using the direct PostgreSQL URL from a secret store. Keep that credential read-only where the provider supports it; do not put it in source control, build logs, or a client-facing runtime. Alert the named backup operator on missing or failed runs.
- Stream a PostgreSQL custom-format dump directly through client-side `age` encryption to an independent private object-storage destination. The job uses only the age **recipient** public key. Do not write an unencrypted dump to persistent disk. Record a UTC timestamp, database identity without credentials, migration revision, byte count, and SHA-256 of the encrypted artifact in a small manifest.
- Proposed retention: 35 daily copies and 12 month-end copies. Keep the month-end copy separately tagged so daily expiration cannot remove it. Enable object versioning and lifecycle rules only after the owner has reviewed the destination and cost. Use a dedicated bucket/container prefix for this clinic and environment.
- Grant the backup identity permission to write and list only its destination prefix. Give restore operators a separate identity that can read that prefix. Keep storage administration separate from database administration. Keep the age private identity out of Vercel, the backup runner, and the object store; hold two tested recovery copies in separate approved secure locations under named custodian ownership. Do not rely on the storage administrator alone to decrypt.
- The clinic owner approves the schedule, retention, restore operators, and recovery objectives. A named operator monitors each run and performs quarterly restore drills. Record the owner, operator, recovery contacts, and key custodians in the clinic's operations record before activation.

### Backup command shape

Use the direct database URL and stream encryption before the dump reaches persistent storage. Keep `BACKUP_AGE_RECIPIENT` in protected runner configuration; it is public-key material, not the private recovery identity.

```sh
set -euo pipefail
umask 077
pg_dump --format=custom --no-owner --no-privileges --dbname="$DATABASE_URL" \
  | age --encrypt --recipient "$BACKUP_AGE_RECIPIENT" > "$BACKUP_DESTINATION"
sha256sum "$BACKUP_DESTINATION" > "$BACKUP_DESTINATION.sha256"
```

Upload the encrypted artifact and manifest only after the owner has approved the destination, access policies, cost, and retention. Never transmit a database dump off-host before that approval. Never store `BACKUP_AGE_IDENTITY_FILE` beside the encrypted backups.

### Restore procedure

Select a dated encrypted object, verify its manifest and checksum, and restore into a **new empty database**. Never restore over the source. Use a controlled restore host with a separate read identity and the private key supplied from its approved recovery location:

```sh
set -euo pipefail
age --decrypt --identity "$BACKUP_AGE_IDENTITY_FILE" "$BACKUP_SOURCE" \
  | pg_restore --exit-on-error --no-owner --no-privileges --dbname="$RESTORE_DATABASE_URL"
```

Before accepting the restore, verify the database identity and migration state, compare table and representative-record counts, inspect foreign keys, CHECK/exclusion constraints, indexes and triggers, and run approved application smoke checks. Record the selected backup time, restore start/end times, checksum result, migration result, and validation evidence. Keep the source untouched. Do not use real patient data in a local drill.

### Proposed objectives and current evidence

The proposed **RPO is at most 24 hours** with daily backups. The proposed **RTO is within 4 hours** from incident declaration to a validated restore. These are targets only; they are not service guarantees and remain subject to provider plan, workload, owner approval, and a timed operational drill. The local synthetic PostgreSQL drill documented in the M5 readiness report validates a small logical dump/restore only. It does not test encryption, off-host transmission, object permissions, lifecycle, key recovery, provider snapshots, or either objective.
