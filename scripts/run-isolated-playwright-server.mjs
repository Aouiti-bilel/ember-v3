import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { createJiti } from "jiti";
import { hashPassword } from "better-auth/crypto";

const email = "cabinet.e2e@example.test";
const ownerMarkerName = ".ember-v3-playwright-owned";
const distMarkerName = ".ember-v3-next-dist-owned";

function assertSafeEnvironment(projectDirectory, runId, runDirectory, databaseUrl, distDirectory) {
  if (process.env.NODE_ENV === "production" || process.env.CI || process.env.VERCEL || process.env.RAILWAY_ENVIRONMENT) {
    throw new Error("Refusing to start isolated Playwright provisioning in a production, CI, or deployment environment.");
  }
  if (!/^[0-9a-f-]{36}$/i.test(runId) || distDirectory !== `.next-e2e-${runId}`) throw new Error("Playwright run identifiers are invalid.");
  const expectedRunDirectory = path.resolve(os.tmpdir(), "ember-v3-playwright", runId);
  if (path.resolve(runDirectory) !== expectedRunDirectory || existsSync(runDirectory)) throw new Error("Refusing a pre-existing or unexpected Playwright temporary directory.");
  const parsedDatabaseUrl = new URL(databaseUrl);
  if (!/^\/ember_m5_e2e_[0-9a-f]+$/i.test(parsedDatabaseUrl.pathname) || !["127.0.0.1", "localhost", "::1"].includes(parsedDatabaseUrl.hostname)) {
    throw new Error("Playwright requires its run-owned local PostgreSQL database.");
  }
  const origin = new URL(process.env.BETTER_AUTH_URL ?? "");
  const port = process.env.PLAYWRIGHT_PORT ?? "3101";
  if (origin.protocol !== "http:" || !["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname) || origin.port !== port) {
    throw new Error("Playwright authentication origin must match the local server port.");
  }
  return expectedRunDirectory;
}

function cleanupOwnedRun(projectDirectory, runId, runDirectory, distDirectory) {
  const expectedRunDirectory = path.resolve(os.tmpdir(), "ember-v3-playwright", runId);
  if (path.resolve(runDirectory) !== expectedRunDirectory || !existsSync(runDirectory)) return;
  const resolvedRunDirectory = realpathSync(runDirectory);
  const resolvedTempRoot = realpathSync(os.tmpdir());
  if (!resolvedRunDirectory.startsWith(`${resolvedTempRoot}${path.sep}`) || path.basename(resolvedRunDirectory) !== runId
    || readFileSync(path.join(resolvedRunDirectory, ownerMarkerName), "utf8") !== runId
    || readFileSync(path.join(resolvedRunDirectory, distMarkerName), "utf8") !== distDirectory) {
    throw new Error("Refusing cleanup because the Playwright ownership markers do not match.");
  }
  const distPath = path.resolve(projectDirectory, distDirectory);
  if (existsSync(distPath)) {
    if (realpathSync(distPath) !== distPath || path.basename(distPath) !== `.next-e2e-${runId}`) {
      throw new Error("Refusing cleanup of an unexpected Next.js test output path.");
    }
    rmSync(distPath, { recursive: true, force: false });
  }
  rmSync(resolvedRunDirectory, { recursive: true, force: false });
}

async function prepareDatabase(databaseUrl, credentialsPath) {
  const migration = spawnSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy", "--config", "prisma.config.ts"], {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_URL: databaseUrl, DATABASE_URL_POOLED: databaseUrl },
    stdio: "inherit",
  });
  if (migration.error || migration.status !== 0) throw new Error(`Isolated PostgreSQL migration failed with status ${migration.status ?? "unknown"}.`);

  const password = randomBytes(36).toString("base64url");
  writeFileSync(credentialsPath, JSON.stringify({ email, password }), { encoding: "utf8", mode: 0o600, flag: "wx" });
  const jiti = createJiti(import.meta.url, {
    alias: {
      "@": path.join(process.cwd(), "src"),
      "server-only": path.join(process.cwd(), "node_modules/next/dist/compiled/server-only/empty.js"),
    },
  });
  const { prisma } = await jiti.import("../src/lib/prisma.ts");
  const now = new Date();
  try {
    await prisma.user.create({
      data: {
        id: "e2e-cabinet-user", name: "Synthetic E2E Cabinet", email, emailVerified: true, createdAt: now, updatedAt: now,
        accounts: { create: { id: "e2e-cabinet-account", accountId: "e2e-cabinet-user", providerId: "credential", password: await hashPassword(password), createdAt: now, updatedAt: now } },
      },
    });
    await prisma.patient.create({ data: { id: "e2e-patient", fullName: "Synthetic E2E Patient", normalizedFullName: "synthetic e2e patient", dateOfBirth: "1990-01-01", createdAt: now, updatedAt: now } });
    await prisma.appointment.create({
      data: { id: "e2e-appointment", patientId: "e2e-patient", date: new Date("2040-01-02T10:00:00.000Z"), type: "CONSULTATION", source: "SCHEDULED", status: "SCHEDULED", createdAt: now, updatedAt: now },
    });
    await prisma.clinicDaySchedule.createMany({
      data: Array.from({ length: 7 }, (_, index) => ({ id: `e2e-day-${index + 1}`, weekday: index + 1, isOpen: true, opensAt: "09:00", closesAt: "17:00" })),
    });
  } finally {
    await prisma.$disconnect();
  }
}

const projectDirectory = process.cwd();
const runId = process.env.EMBER_E2E_RUN_ID;
const runDirectory = process.env.EMBER_E2E_RUN_DIRECTORY;
const databaseUrl = process.env.DATABASE_URL;
const credentialsPath = process.env.EMBER_E2E_CREDENTIALS_PATH;
const distDirectory = process.env.EMBER_E2E_DIST_DIR;
const port = process.env.PLAYWRIGHT_PORT ?? "3101";
if (!runId || !runDirectory || !databaseUrl || !credentialsPath || !distDirectory) throw new Error("Isolated Playwright environment is incomplete.");

const expectedRunDirectory = assertSafeEnvironment(projectDirectory, runId, runDirectory, databaseUrl, distDirectory);
mkdirSync(path.dirname(expectedRunDirectory), { recursive: true });
mkdirSync(expectedRunDirectory, { recursive: false });
writeFileSync(path.join(expectedRunDirectory, ownerMarkerName), runId, { flag: "wx" });
writeFileSync(path.join(expectedRunDirectory, distMarkerName), distDirectory, { flag: "wx" });

try {
  await prepareDatabase(databaseUrl, credentialsPath);
} catch (error) {
  cleanupOwnedRun(projectDirectory, runId, runDirectory, distDirectory);
  console.error(error instanceof Error ? error.message : "Isolated Playwright setup failed.");
  process.exit(1);
}

const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--hostname", "127.0.0.1", "--port", port], {
  cwd: projectDirectory,
  env: process.env,
  stdio: "inherit",
});
const forwardSignal = (signal) => {
  if (process.platform === "win32" && server.pid) {
    spawnSync("taskkill.exe", ["/PID", String(server.pid), "/T", "/F"], { stdio: "ignore" });
  } else {
    server.kill(signal);
  }
};
process.on("SIGINT", forwardSignal);
process.on("SIGTERM", forwardSignal);
server.on("error", (error) => {
  console.error(`Isolated Next.js server failed to start: ${error.message}`);
  process.exitCode = 1;
});
server.on("close", (code) => {
  try {
    cleanupOwnedRun(projectDirectory, runId, runDirectory, distDirectory);
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Isolated Playwright cleanup failed.");
    process.exitCode = 1;
  }
  process.exitCode ||= code ?? 0;
});
