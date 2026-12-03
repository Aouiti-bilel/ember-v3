import { spawnSync } from "node:child_process";
import { URL } from "node:url";

function parsePostgresUrl(value, name) {
  if (!value) throw new Error(`${name} is required to deploy PostgreSQL migrations.`);
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${name} must be a PostgreSQL connection URL.`);
  }
  if (!["postgres:", "postgresql:"].includes(url.protocol) || !url.hostname || !url.pathname.slice(1)) {
    throw new Error(`${name} must be a complete PostgreSQL connection URL.`);
  }
  return url;
}

const directUrl = parsePostgresUrl(process.env.DATABASE_URL, "DATABASE_URL");
const pooledUrl = parsePostgresUrl(process.env.DATABASE_URL_POOLED, "DATABASE_URL_POOLED");
const isVercel = Boolean(process.env.VERCEL);
const isLoopback = ["localhost", "127.0.0.1", "::1"].includes(directUrl.hostname);
const allowedTlsModes = ["require", "verify-ca", "verify-full"];

if (!allowedTlsModes.includes(directUrl.searchParams.get("sslmode") ?? "") && !(isLoopback && !directUrl.searchParams.has("sslmode"))) {
  throw new Error("Remote PostgreSQL migrations require TLS; TLS may not be disabled or certificate verification bypassed.");
}

if (isVercel && process.env.VERCEL_ENV !== "production") {
  throw new Error("Database migrations are permitted only in an explicitly selected Vercel production release job.");
}
if (!isVercel && !isLoopback && process.env.EMBER_ALLOW_REMOTE_MIGRATION !== "1") {
  throw new Error("Remote migration requires an explicitly approved release job (EMBER_ALLOW_REMOTE_MIGRATION=1).");
}
if (isVercel && directUrl.hostname === pooledUrl.hostname) {
  throw new Error("DATABASE_URL must be the direct Prisma Postgres URL; DATABASE_URL_POOLED must be the separate pooled URL.");
}
if (isLoopback && !/^\/ember_m5_[a-z0-9_]+$/i.test(directUrl.pathname)) {
  throw new Error("Local migration is restricted to a clearly named isolated M5 test database.");
}

const result = spawnSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy", "--config", "prisma.config.ts"], {
  cwd: process.cwd(),
  env: process.env,
  stdio: "inherit",
});

if (result.error) throw result.error;
if (result.status !== 0) process.exitCode = result.status ?? 1;
