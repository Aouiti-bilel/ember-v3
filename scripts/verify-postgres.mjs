import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import "dotenv/config";

if (process.env.NODE_ENV === "production" || process.env.VERCEL) {
  throw new Error("Local PostgreSQL verification is disabled in production and deployment environments.");
}

let adminUrl;
try {
  adminUrl = new URL(process.env.DATABASE_URL ?? "");
} catch {
  throw new Error("Set DATABASE_URL to a local PostgreSQL development database before running tests.");
}
if (!["postgres:", "postgresql:"].includes(adminUrl.protocol)
  || !["127.0.0.1", "localhost", "::1"].includes(adminUrl.hostname)
  || !/^\/(ember_v3_dev|ember_m5_admin)$/i.test(adminUrl.pathname)) {
  throw new Error("PostgreSQL tests create and drop a disposable database only from a loopback ember_v3_dev or ember_m5_admin connection.");
}

const databaseName = `ember_m5_test_${randomUUID().replaceAll("-", "")}`;
const testUrl = new URL(adminUrl);
testUrl.pathname = `/${databaseName}`;
testUrl.searchParams.set("schema", "public");
const testDatabaseUrl = testUrl.toString();

async function withAdmin(operation) {
  const client = new Client({ connectionString: adminUrl.toString() });
  await client.connect();
  try {
    return await operation(client);
  } finally {
    await client.end();
  }
}

await withAdmin((client) => client.query(`CREATE DATABASE "${databaseName}"`));
let exitCode = 1;
try {
  const env = { ...process.env, DATABASE_URL: testDatabaseUrl, DATABASE_URL_POOLED: testDatabaseUrl, EMBER_PG_TEST: "1" };
  const migration = spawnSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy", "--config", "prisma.config.ts"], {
    cwd: process.cwd(), env, stdio: "inherit",
  });
  if (migration.error) throw migration.error;
  if (migration.status !== 0) throw new Error(`PostgreSQL test migration failed with status ${migration.status ?? "unknown"}.`);

  const testArgs = process.argv.includes("--all")
    ? ["run"]
    : process.argv.includes("--auth-expiry")
      ? ["run", "src/lib/auth.test.ts", "-t", "rejects a session after its stored expiration time"]
    : process.argv.includes("--auth")
      ? ["run", "src/lib/auth.test.ts"]
      : ["run", "tests/postgres.integration.test.ts"];
  const result = spawnSync(process.execPath, ["node_modules/vitest/vitest.mjs", ...testArgs], { cwd: process.cwd(), env, stdio: "inherit" });
  if (result.error) throw result.error;
  exitCode = result.status ?? 1;
} finally {
  await withAdmin(async (client) => {
    await client.query("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()", [databaseName]);
    await client.query(`DROP DATABASE IF EXISTS "${databaseName}"`);
  });
}
process.exitCode = exitCode;
