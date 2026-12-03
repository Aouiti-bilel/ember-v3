import { Client } from "pg";
import { readdirSync } from "node:fs";

export default async function globalSetup() {
  const runId = process.env.EMBER_E2E_RUN_ID;
  const databaseUrl = process.env.EMBER_E2E_DATABASE_URL;
  if (!runId || !/^[0-9a-f-]{36}$/i.test(runId) || !databaseUrl) {
    throw new Error("Playwright's isolated PostgreSQL run markers are invalid.");
  }
  const parsedUrl = new URL(databaseUrl);
  if (!/^\/ember_m5_e2e_[0-9a-f]+$/i.test(parsedUrl.pathname) || !["127.0.0.1", "localhost", "::1"].includes(parsedUrl.hostname)) {
    throw new Error("Playwright must use its run-owned local PostgreSQL database.");
  }

  const database = new Client({ connectionString: databaseUrl });
  await database.connect();
  try {
    const migrationResult = await database.query<{ count: number }>(
      'SELECT COUNT(*)::int AS count FROM "_prisma_migrations" WHERE "finished_at" IS NOT NULL AND "rolled_back_at" IS NULL',
    );
    const expectedMigrations = readdirSync("prisma/migrations", { withFileTypes: true }).filter((entry) => entry.isDirectory()).length;
    if (migrationResult.rows[0].count !== expectedMigrations) throw new Error("Isolated PostgreSQL database does not have the complete migration set.");
    const { rows } = await database.query<{ users: number; accounts: number; patients: number }>(
      'SELECT (SELECT COUNT(*)::int FROM "User") AS users, (SELECT COUNT(*)::int FROM "Account") AS accounts, (SELECT COUNT(*)::int FROM "Patient") AS patients',
    );
    if (rows[0].users !== 1 || rows[0].accounts !== 1 || rows[0].patients !== 1) {
      throw new Error("Isolated PostgreSQL database does not contain exactly the expected synthetic seed rows.");
    }
  } finally {
    await database.end();
  }
}
