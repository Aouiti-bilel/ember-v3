import "dotenv/config";
import { existsSync, lstatSync, realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
import { makeSignature } from "better-auth/crypto";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const targetEmail = "cabinet.local@example.test";
const expectedDatabaseUrl = "file:./prisma/ember-v3.db";
const sensitiveValues = new Set([targetEmail]);
const betterAuthErrors = [];
const deploymentMarkers = ["CI", "VERCEL", "VERCEL_ENV", "AWS_LAMBDA_FUNCTION_NAME", "AWS_EXECUTION_ENV", "FLY_APP_NAME", "RAILWAY_ENVIRONMENT", "RENDER", "HEROKU_APP_NAME", "NETLIFY"];

function redact(value) {
  let output = String(value);
  for (const secret of sensitiveValues) if (secret) output = output.split(secret).join("[REDACTED]");
  return output;
}

function errorSummary(value, depth = 0) {
  if (!value || typeof value !== "object" || depth > 2) return redact(value);
  const parts = [];
  if (typeof value.name === "string") parts.push(value.name);
  if (typeof value.message === "string") parts.push(value.message);
  if (typeof value.code === "string" || typeof value.code === "number") parts.push(`code=${value.code}`);
  if (value.cause && depth < 2) parts.push(`cause: ${errorSummary(value.cause, depth + 1)}`);
  return redact(parts.join(": ") || "non-error diagnostic omitted");
}

function checkLocalEnvironment() {
  if (process.cwd() !== repoRoot || process.env.NODE_ENV !== "development" || process.env.EMBER_LOCAL_PROVISIONING !== "1") {
    throw new Error("Refusing to run outside the guarded local development environment.");
  }
  if (process.env.DATABASE_URL !== expectedDatabaseUrl) throw new Error("Refusing to run against a non-canonical database URL.");
  let authUrl;
  try { authUrl = new URL(process.env.BETTER_AUTH_URL); } catch { throw new Error("BETTER_AUTH_URL must be a loopback origin."); }
  if (
    authUrl.protocol !== "http:" ||
    !["localhost", "127.0.0.1", "[::1]", "::1"].includes(authUrl.hostname) ||
    authUrl.username || authUrl.password || authUrl.pathname !== "/" || authUrl.search || authUrl.hash ||
    process.env.BETTER_AUTH_URL !== authUrl.origin
  ) {
    throw new Error("Refusing to run unless BETTER_AUTH_URL is the normalized HTTP loopback origin configured as trusted.");
  }
  if (deploymentMarkers.some((key) => process.env[key] && !["0", "false", "no"].includes(process.env[key].toLowerCase()))) {
    throw new Error("Refusing to run in a CI or deployment environment.");
  }
  const dbPath = path.join(repoRoot, "prisma", "ember-v3.db");
  if (!existsSync(dbPath) || !lstatSync(dbPath).isFile() || !realpathSync(dbPath).startsWith(`${repoRoot}${path.sep}`)) {
    throw new Error("The existing canonical local database is unavailable or resolves outside the repository.");
  }
  return authUrl.origin;
}

async function main() {
  const trustedLoopbackOrigin = checkLocalEnvironment();
  if (process.env.BETTER_AUTH_SECRET) sensitiveValues.add(process.env.BETTER_AUTH_SECRET);
  const jiti = createJiti(import.meta.url, {
    alias: {
      "@": path.join(repoRoot, "src"),
      "server-only": path.join(repoRoot, "node_modules/next/dist/compiled/server-only/empty.js"),
    },
  });
  const [{ getLocalProvisioningAuth }, { prisma }] = await Promise.all([
    jiti.import("../src/lib/auth.ts"),
    jiti.import("../src/lib/prisma.ts"),
  ]);
  const auth = getLocalProvisioningAuth({
    level: "error",
    log(level, message, ...args) {
      if (message.includes("Failed to delete session from database")) {
        betterAuthErrors.push({ level, message: redact(message), details: args.map((arg) => errorSummary(arg)).join("; ") });
      }
    },
  });
  const context = await auth.$context;
  const users = await prisma.user.findMany({ where: { email: targetEmail }, select: { id: true } });
  if (await prisma.user.count() !== 1 || users.length !== 1) throw new Error("Expected exactly the existing synthetic cabinet user; no request was sent.");
  const sessions = await prisma.session.findMany({ where: { userId: users[0].id }, select: { id: true, token: true, expiresAt: true } });
  if (sessions.length !== 1 || sessions[0].expiresAt.getTime() <= Date.now()) {
    throw new Error("Expected exactly one unexpired target session; no request was sent.");
  }

  const session = sessions[0];
  sensitiveValues.add(session.id);
  sensitiveValues.add(session.token);
  const cookieName = context.authCookies.sessionToken.name;
  const signedCookieValue = `${session.token}.${await makeSignature(session.token, context.secret)}`;
  const signedCookie = encodeURIComponent(signedCookieValue);
  sensitiveValues.add(signedCookie);
  sensitiveValues.add(signedCookieValue);
  for (const component of signedCookieValue.split(".")) sensitiveValues.add(component);

  // Exactly one sign-out request, scoped to the one existing target session.
  const response = await auth.handler(new Request(`${process.env.BETTER_AUTH_URL}/api/auth/sign-out`, {
    method: "POST",
    headers: {
      cookie: `${cookieName}=${signedCookie}`,
      origin: trustedLoopbackOrigin,
    },
  }));
  await prisma.$disconnect();
  console.log(`Target sign-out HTTP status: ${response.status}.`);
  if (betterAuthErrors.length) {
    for (const entry of betterAuthErrors) {
      console.error(`Better Auth internal deletion error (${entry.level}): ${redact(entry.message)}${entry.details ? ` — ${redact(entry.details)}` : ""}`);
    }
  } else {
    console.log("Better Auth emitted no internal session-deletion error.");
  }
  if (!response.ok) process.exitCode = 1;
}

main().catch(async (error) => {
  console.error(redact(error instanceof Error ? error.message : "Targeted session diagnostic failed."));
  process.exitCode = 1;
});
