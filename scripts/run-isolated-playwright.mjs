import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { Client } from "pg";
import "dotenv/config";
import os from "node:os";
import path from "node:path";

if (process.env.NODE_ENV === "production" || process.env.CI || process.env.VERCEL || process.env.RAILWAY_ENVIRONMENT) {
  console.error("Refusing to start isolated Playwright in a production, CI, or deployment environment.");
  process.exit(1);
}

const projectDirectory = process.cwd();
const playwrightCli = path.join(projectDirectory, "node_modules", "playwright", "cli.js");
const runId = randomUUID();
const runDirectory = path.resolve(os.tmpdir(), "ember-v3-playwright", runId);
const outputDirectory = path.resolve(os.tmpdir(), "ember-v3-playwright-results", runId);
const outputOwnerFile = path.join(path.dirname(outputDirectory), `${runId}.owned`);
const distDirectory = `.next-e2e-${runId}`;
const adminDatabaseUrl = process.env.DATABASE_URL;
if (!adminDatabaseUrl) throw new Error("Set DATABASE_URL to a local PostgreSQL database before running E2E tests.");
const adminUrl = new URL(adminDatabaseUrl);
if (!['postgres:', 'postgresql:'].includes(adminUrl.protocol)
  || !["127.0.0.1", "localhost", "::1"].includes(adminUrl.hostname)
  || !/^\/(ember_v3_dev|ember_m5_[a-z0-9_]+)$/i.test(adminUrl.pathname)) {
  throw new Error("E2E database administration is restricted to a loopback ember_v3_dev or ember_m5_* database.");
}
const databaseName = `ember_m5_e2e_${runId.replaceAll("-", "")}`;
const databaseUrlObject = new URL(adminDatabaseUrl);
databaseUrlObject.pathname = `/${databaseName}`;
databaseUrlObject.searchParams.set("schema", "public");
const databaseUrl = databaseUrlObject.toString();
const credentialsPath = path.join(runDirectory, "credentials.json");
const authStatePath = path.join(runDirectory, "auth-state.json");

async function createTestDatabase() {
  const client = new Client({ connectionString: adminDatabaseUrl });
  await client.connect();
  try {
    await client.query(`CREATE DATABASE "${databaseName}"`);
  } finally {
    await client.end();
  }
}

async function dropTestDatabase() {
  const client = new Client({ connectionString: adminDatabaseUrl });
  await client.connect();
  try {
    await client.query("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()", [databaseName]);
    await client.query(`DROP DATABASE IF EXISTS "${databaseName}"`);
  } finally {
    await client.end();
  }
}

function normalizePath(value) {
  const resolved = path.resolve(value).replace(/^\\\\\?\\/u, "");
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

function cleanupOwnedRun() {
  const expectedTempRoot = realpathSync(os.tmpdir());
  if (existsSync(runDirectory)) {
    const resolvedRunDirectory = realpathSync(runDirectory);
    if (normalizePath(resolvedRunDirectory) !== normalizePath(runDirectory)
      || normalizePath(path.dirname(resolvedRunDirectory)) !== normalizePath(path.join(expectedTempRoot, "ember-v3-playwright"))
      || path.basename(resolvedRunDirectory) !== runId
      || readFileSync(path.join(resolvedRunDirectory, ".ember-v3-playwright-owned"), "utf8") !== runId
      || readFileSync(path.join(resolvedRunDirectory, ".ember-v3-next-dist-owned"), "utf8") !== distDirectory) {
      throw new Error("Refusing cleanup because Playwright run ownership markers do not match this run.");
    }

    const distPath = path.resolve(projectDirectory, distDirectory);
    if (existsSync(distPath)) {
      if (normalizePath(realpathSync(distPath)) !== normalizePath(distPath)
        || path.basename(distPath) !== distDirectory) {
        throw new Error("Refusing cleanup of a redirected or unexpected Next.js test output path.");
      }
      rmSync(distPath, { recursive: true, force: false });
    }
    rmSync(resolvedRunDirectory, { recursive: true, force: false });
  }

  if (existsSync(outputDirectory)) {
    const resolvedOutputDirectory = realpathSync(outputDirectory);
    const expectedOutputParent = path.join(expectedTempRoot, "ember-v3-playwright-results");
    if (normalizePath(resolvedOutputDirectory) !== normalizePath(outputDirectory)
      || normalizePath(path.dirname(resolvedOutputDirectory)) !== normalizePath(expectedOutputParent)
      || path.basename(resolvedOutputDirectory) !== runId
      || !existsSync(outputOwnerFile)
      || readFileSync(outputOwnerFile, "utf8") !== runId) {
      throw new Error("Refusing cleanup because Playwright result ownership markers do not match this run.");
    }
    rmSync(resolvedOutputDirectory, { recursive: true, force: false });
    rmSync(outputOwnerFile, { force: false });
  } else if (existsSync(outputOwnerFile)) {
    if (readFileSync(outputOwnerFile, "utf8") !== runId) throw new Error("Refusing to remove an unexpected Playwright result marker.");
    rmSync(outputOwnerFile, { force: false });
  }
}

mkdirSync(path.dirname(outputDirectory), { recursive: true });
if (existsSync(outputDirectory) || existsSync(outputOwnerFile)) throw new Error("Refusing to reuse a pre-existing Playwright result directory.");
mkdirSync(outputDirectory, { recursive: false });
writeFileSync(outputOwnerFile, runId, { encoding: "utf8", flag: "wx" });

try {
  await createTestDatabase();
} catch (error) {
  rmSync(outputDirectory, { recursive: true, force: false });
  rmSync(outputOwnerFile, { force: false });
  throw error;
}

const child = spawn(process.execPath, [playwrightCli, "test", ...process.argv.slice(2)], {
  cwd: projectDirectory,
  env: {
    ...process.env,
    EMBER_E2E_RUN_ID: runId,
    EMBER_E2E_RUN_DIRECTORY: runDirectory,
    EMBER_E2E_OUTPUT_DIR: outputDirectory,
    EMBER_E2E_DATABASE_URL: databaseUrl,
    DATABASE_URL: databaseUrl,
    DATABASE_URL_POOLED: databaseUrl,
    EMBER_E2E_AUTH_STATE_PATH: authStatePath,
    EMBER_E2E_CREDENTIALS_PATH: credentialsPath,
    EMBER_E2E_DIST_DIR: distDirectory,
  },
  stdio: "inherit",
});

child.on("error", (error) => {
  console.error(`Could not start isolated Playwright: ${error.message}`);
  process.exitCode = 1;
});
child.on("close", (code, signal) => {
  void dropTestDatabase().catch((error) => {
    console.error(error instanceof Error ? "Could not remove the run-owned PostgreSQL test database." : "PostgreSQL test database cleanup failed.");
    process.exitCode = 1;
  }).finally(() => {
  try {
    cleanupOwnedRun();
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Isolated Playwright cleanup failed.");
    process.exitCode = 1;
  }
  if (process.exitCode === undefined) process.exitCode = code ?? (signal ? 1 : 0);
  });
});
