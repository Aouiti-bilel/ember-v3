import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";
import { readProvisionInput } from "./provision-input.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const deploymentMarkers = [
  "CI", "VERCEL", "VERCEL_ENV", "AWS_LAMBDA_FUNCTION_NAME", "AWS_EXECUTION_ENV",
  "FLY_APP_NAME", "RAILWAY_ENVIRONMENT", "RENDER", "HEROKU_APP_NAME", "NETLIFY",
];
const sensitiveValues = new Set();
const betterAuthErrors = [];
let currentOperation = "startup";

function redactDiagnostic(value) {
  let redacted = String(value);
  for (const sensitiveValue of sensitiveValues) {
    if (sensitiveValue) redacted = redacted.split(sensitiveValue).join("[REDACTED]");
  }
  return redacted;
}

function errorSummary(value, depth = 0) {
  if (depth > 2 || !value || typeof value !== "object") return redactDiagnostic(value);
  const fields = [];
  if (typeof value.name === "string") fields.push(value.name);
  if (typeof value.message === "string") fields.push(value.message);
  if (typeof value.code === "string" || typeof value.code === "number") fields.push(`code=${value.code}`);
  if (value.cause && depth < 2) fields.push(`cause: ${errorSummary(value.cause, depth + 1)}`);
  return redactDiagnostic(fields.join(": ") || "non-error diagnostic omitted");
}

const localProvisioningLogger = {
  level: "error",
  log(level, message, ...args) {
    if (message.includes("Failed to delete session from database")) {
      betterAuthErrors.push({
        level,
        message: redactDiagnostic(message),
        details: args.map((argument) => errorSummary(argument)).join("; "),
      });
    }
  },
};

function guardLocalEnvironment() {
  if (process.cwd() !== repoRoot) throw new Error("Run this script from the Ember repository root.");
  if (process.env.NODE_ENV !== "development") throw new Error("Refusing to run unless NODE_ENV is development.");
  if (process.env.EMBER_LOCAL_PROVISIONING !== "1") throw new Error("Use the guarded PowerShell provisioning wrapper.");
  if (process.env.BETTER_AUTH_URL === undefined) throw new Error("BETTER_AUTH_URL must point to a loopback origin.");
  let authUrl;
  try { authUrl = new URL(process.env.BETTER_AUTH_URL); } catch { throw new Error("BETTER_AUTH_URL must point to a loopback origin."); }
  if (authUrl.protocol !== "http:" || !["localhost", "127.0.0.1", "[::1]", "::1"].includes(authUrl.hostname) || authUrl.username || authUrl.password) {
    throw new Error("Refusing to run unless BETTER_AUTH_URL is an HTTP loopback origin.");
  }
  for (const marker of deploymentMarkers) {
    if (process.env[marker] && !["0", "false", "no"].includes(process.env[marker].toLowerCase())) {
      throw new Error(`Refusing to run in an environment marked ${marker}.`);
    }
  }
  for (const variable of ["DATABASE_URL", "DATABASE_URL_POOLED"]) {
    const value = process.env[variable];
    if (!value) {
      if (variable === "DATABASE_URL") throw new Error("DATABASE_URL must identify the local PostgreSQL development database.");
      continue;
    }
    sensitiveValues.add(value);
    let databaseUrl;
    try { databaseUrl = new URL(value); } catch { throw new Error(`${variable} must identify the local PostgreSQL development database.`); }
    if (databaseUrl.username) sensitiveValues.add(decodeURIComponent(databaseUrl.username));
    if (databaseUrl.password) sensitiveValues.add(decodeURIComponent(databaseUrl.password));
    if (!["postgres:", "postgresql:"].includes(databaseUrl.protocol)
      || databaseUrl.hostname !== "127.0.0.1"
      || databaseUrl.port !== "55487"
      || databaseUrl.pathname !== "/ember_v3_dev") {
      throw new Error(`Refusing ${variable} outside 127.0.0.1:55487/ember_v3_dev.`);
    }
  }
  return authUrl.origin;
}

function getJiti() {
  return createJiti(import.meta.url, {
    // Prisma's runtime expects Node built-ins such as node:path to remain
    // namespace objects; Jiti's default interop proxy hides that namespace.
    interopDefault: false,
    alias: {
      "@": path.join(repoRoot, "src"),
      "server-only": path.join(repoRoot, "node_modules/next/dist/compiled/server-only/empty.js"),
    },
  });
}

function cookieHeader(response) {
  const cookies = response.headers.getSetCookie().map((cookie) => cookie.split(";", 1)[0]);
  const sessionCookie = cookies.find((cookie) => cookie.includes("session_token="));
  if (!sessionCookie) throw new Error("Sign-in did not issue a session cookie.");
  return cookies.join("; ");
}

async function main() {
  currentOperation = "local environment checks";
  const trustedLocalOrigin = guardLocalEnvironment();
  currentOperation = "reading secure stdin input";
  const { email, password } = await readProvisionInput(process.stdin, (value) => sensitiveValues.add(value));
  sensitiveValues.add(email);
  if (process.env.BETTER_AUTH_SECRET) sensitiveValues.add(process.env.BETTER_AUTH_SECRET);
  currentOperation = "loading application modules";
  const jiti = getJiti();
  const [{ getLocalProvisioningAuth }, { prisma }] = await Promise.all([
    jiti.import("../src/lib/auth.ts"),
    jiti.import("../src/lib/prisma.ts"),
  ]);
  currentOperation = "initializing local Better Auth";
  const auth = getLocalProvisioningAuth(localProvisioningLogger);
  const context = await auth.$context;
  const { runWithTransaction } = await import("@better-auth/core/context");
  currentOperation = "checking existing users";
  const userCount = await prisma.user.count();
  let user = null;

  if (userCount === 0) {
    currentOperation = "hashing the password with Better Auth";
    const hash = await context.password.hash(password);
    sensitiveValues.add(hash);
    currentOperation = "transactional user and credential-account creation";
    await runWithTransaction(context.adapter, async () => {
      user = await context.internalAdapter.createUser(
        { name: "Ember Shared Cabinet", email, emailVerified: true },
        { method: "email-password" },
      );
      await context.internalAdapter.linkAccount({
        userId: user.id,
        providerId: "credential",
        accountId: user.id,
        password: hash,
      });
    });
    console.log(`Created the single synthetic cabinet account: ${email}`);
  } else {
    if (userCount !== 1) throw new Error("Unexpected user count; refusing to provision or modify accounts.");
    user = await prisma.user.findUnique({ where: { email } });
    if (!user) throw new Error("An unexpected user already exists; refusing to provision or modify accounts.");
    const accounts = await prisma.account.findMany({ where: { userId: user.id } });
    const credentials = accounts.filter((account) => account.providerId === "credential");
    if (accounts.length !== 1 || credentials.length !== 1 || credentials[0].accountId !== user.id || !credentials[0].password) {
      throw new Error("The existing account is incomplete or unexpected; refusing to change it.");
    }
    console.log(`Found the existing synthetic cabinet account without changing its password: ${email}`);
  }

  const preexistingSessionCount = await prisma.session.count();
  currentOperation = "sign-in verification";
  const signIn = await auth.handler(new Request(`${process.env.BETTER_AUTH_URL}/api/auth/sign-in/email`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password, rememberMe: true }),
  }));
  if (!signIn.ok) throw new Error("Sign-in verification failed; account credentials were not reported.");
  const cookie = cookieHeader(signIn);
  for (const cookiePart of cookie.split(";")) {
    const trimmedCookie = cookiePart.trim();
    const separatorIndex = trimmedCookie.indexOf("=");
    sensitiveValues.add(trimmedCookie);
    if (separatorIndex >= 0) {
      const cookieValue = trimmedCookie.slice(separatorIndex + 1);
      sensitiveValues.add(cookieValue);
      for (const cookieComponent of cookieValue.split(".")) sensitiveValues.add(cookieComponent);
    }
  }
  currentOperation = "session validation";
  const activeResponse = await auth.handler(new Request(`${process.env.BETTER_AUTH_URL}/api/auth/get-session`, { headers: { cookie } }));
  const active = await activeResponse.json();
  if (!active?.session?.id || active.user?.email !== email) throw new Error("The newly created session could not be validated.");

  const storedSession = await prisma.session.findUnique({ where: { id: active.session.id } });
  if (!storedSession || storedSession.expiresAt.getTime() <= Date.now()) throw new Error("The verification session was not persisted with a future expiry.");

  currentOperation = "verification-session revocation";
  const signOut = await auth.handler(new Request(`${process.env.BETTER_AUTH_URL}/api/auth/sign-out`, {
    method: "POST",
    headers: { cookie, origin: trustedLocalOrigin },
  }));
  const sessionAfterSignOut = await prisma.session.findUnique({ where: { id: active.session.id } });
  if (!signOut.ok || sessionAfterSignOut) {
    const internalError = betterAuthErrors.map((entry) => `${entry.level}: ${entry.message}${entry.details ? ` — ${entry.details}` : ""}`).join(" | ");
    const statusDetail = signOut.ok ? "HTTP response succeeded but the session row remains." : `HTTP response status ${signOut.status}.`;
    throw new Error(`Verification session revocation failed: ${statusDetail}${internalError ? ` Better Auth internal deletion error: ${internalError}` : " No internal deletion error was reported by Better Auth."}`);
  }
  const postSignOut = await auth.handler(new Request(`${process.env.BETTER_AUTH_URL}/api/auth/get-session`, { headers: { cookie } }));
  if (await postSignOut.json() !== null) throw new Error("The revoked verification session remained valid.");

  currentOperation = "final authentication-table checks";
  const [finalUserCount, finalAccountCount, finalSessionCount] = await Promise.all([
    prisma.user.count(),
    prisma.account.count(),
    prisma.session.count(),
  ]);
  if (finalUserCount !== 1 || finalAccountCount !== 1 || finalSessionCount !== preexistingSessionCount) {
    throw new Error("Final auth table counts did not preserve the single-account state and pre-existing sessions.");
  }
  console.log("Sign-in succeeded; the persisted session was validated and revoked.");
  console.log(`Database safety check: 1 user, 1 credential account, ${finalSessionCount} pre-existing session(s) preserved; no clinic models were queried or changed.`);
  await prisma.$disconnect();
}

main().catch(async (error) => {
  const diagnostic = error instanceof Error
    ? redactDiagnostic(error.stack ?? error.message)
    : redactDiagnostic("Local provisioning failed with an unknown error.");
  console.error(`Provisioning failed during ${currentOperation}:\n${diagnostic}`);
  process.exitCode = 1;
});
