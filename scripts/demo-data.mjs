import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import "dotenv/config";
import { createJiti } from "jiti";
import { hashPassword } from "better-auth/crypto";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const demoDatabaseUrl = process.env.DATABASE_URL_DEMO;
const seedMarker = "Synthetic demo dataset v1";
const demoEmail = "demo@ember-v3.example.test";
const demoUserId = "demo-cabinet-user";
const demoAccountId = "demo-cabinet-account";
const credentialsPath = path.join(repoRoot, "prisma", "ember-v3-demo.credentials.json");
const deployMarkers = ["CI", "VERCEL", "VERCEL_ENV", "AWS_LAMBDA_FUNCTION_NAME", "AWS_EXECUTION_ENV", "FLY_APP_NAME", "RAILWAY_ENVIRONMENT", "RENDER", "HEROKU_APP_NAME", "NETLIFY"];

const patientFixtures = [
  ["001", "Lina Ben Salem", "+216 20 555 101", 140],
  ["002", "Karim Haddad", "+216 22 555 102", 92],
  ["003", "Maya Trabelsi", "+216 23 555 103", 68],
  ["004", "Omar Gharbi", "+216 24 555 104", 47],
  ["005", "Nour Baccouche", "+216 25 555 105", 36],
  ["006", "Adam Jaziri", "+216 26 555 106", 29],
  ["007", "Salma Ben Youssef", "+216 27 555 107", 20],
  ["008", "Yanis Mansour", "+216 28 555 108", 16],
  ["009", "Ines Charfi", "+216 29 555 109", 12],
  ["010", "Sami Kallel", "+216 50 555 110", 8],
  ["011", "Leila Saidi", "+216 51 555 111", 4],
  ["012", "Rayan Mezni", "+216 52 555 112", 1],
];

function assertSafeEnvironment() {
  if (process.cwd() !== repoRoot) throw new Error("Run demo-data commands from the repository root.");
  if (process.env.NODE_ENV === "production" || deployMarkers.some((key) => process.env[key] && !["0", "false", "no"].includes(process.env[key].toLowerCase()))) {
    throw new Error("Demo data commands are disabled in production, CI, and deployment environments.");
  }
  if (!demoDatabaseUrl) throw new Error("Set DATABASE_URL_DEMO to the separate synthetic PostgreSQL demo database.");
  const url = new URL(demoDatabaseUrl);
  if (!["postgres:", "postgresql:"].includes(url.protocol) || !["localhost", "127.0.0.1", "::1"].includes(url.hostname)
    || !/^\/ember_v3_demo(?:\?.*)?$/i.test(url.pathname + url.search)) {
    throw new Error("Demo data is restricted to the local ember_v3_demo PostgreSQL database.");
  }
}

function applyExistingMigrations() {
  const result = spawnSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy", "--config", "prisma.config.ts"], {
    cwd: repoRoot,
    env: { ...process.env, DATABASE_URL: demoDatabaseUrl, DATABASE_URL_POOLED: demoDatabaseUrl },
    stdio: "inherit",
  });
  if (result.error || result.status !== 0) throw new Error(`Prisma could not apply migrations to the demo database (status ${result.status ?? "unknown"}).`);
}

function localDateTimeToInstant(value) {
  const [datePart, timePart] = value.split("T");
  const [year, month, day] = datePart.split("-").map(Number);
  const [hour, minute] = timePart.split(":").map(Number);
  const naive = Date.UTC(year, month - 1, day, hour, minute);
  const formatter = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tunis", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const values = Object.fromEntries(formatter.formatToParts(new Date(naive)).map(({ type, value }) => [type, value]));
  const displayedAsUtc = Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day), Number(values.hour), Number(values.minute));
  return new Date(naive - (displayedAsUtc - naive));
}

function dateKey(date, offsetDays = 0) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tunis", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const day = new Date(Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day) + offsetDays, 12));
  return `${day.getUTCFullYear()}-${String(day.getUTCMonth() + 1).padStart(2, "0")}-${String(day.getUTCDate()).padStart(2, "0")}`;
}

function normalizedName(name) {
  return name.normalize("NFKD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase().trim().replace(/\s+/gu, " ");
}

function buildFixtures(now) {
  const patients = patientFixtures.map(([suffix, fullName, phone, daysAgo]) => {
    const id = `demo-patient-${suffix}`;
    const numericPhone = phone.replace(/\D/gu, "");
    const createdAt = new Date(now.getTime() - daysAgo * 86_400_000);
    return { id, fullName, normalizedFullName: normalizedName(fullName), phone, normalizedPhone: `+${numericPhone}`, email: null, address: null, dateOfBirth: null, createdAt, updatedAt: createdAt };
  });
  const fixtures = [
    [-7, "09:00", "001", "CONSULTATION", "SCHEDULED", "COMPLETED", "SCHEDULED", "08:58"],
    [-6, "10:00", "002", "FOLLOW_UP", "SCHEDULED", "COMPLETED", "SCHEDULED", "10:04"],
    [-4, "11:30", "003", "CHECK_UP", "SCHEDULED", "NO_SHOW", "SCHEDULED", null],
    [-3, "14:00", "004", "CONSULTATION", "SCHEDULED", "CANCELLED", "SCHEDULED", null],
    [-2, "09:30", "005", "EMERGENCY", "WALK_IN", "COMPLETED", "SCHEDULED", "09:30"],
    [-1, "15:00", "006", "FOLLOW_UP", "SCHEDULED", "LEFT", "SCHEDULED", "15:06"],
    [0, "08:30", "007", "CONSULTATION", "SCHEDULED", "COMPLETED", "SCHEDULED", "08:34"],
    [0, "09:00", "008", "FOLLOW_UP", "SCHEDULED", "COMPLETED", "SCHEDULED", "09:02"],
    [0, "09:30", "009", "CHECK_UP", "SCHEDULED", "CANCELLED", "SCHEDULED", null],
    [0, "10:00", "010", "CONSULTATION", "SCHEDULED", "NO_SHOW", "SCHEDULED", null],
    [0, "10:30", "011", "CONSULTATION", "WALK_IN", "WAITING", "SCHEDULED", "10:30"],
    [0, "11:00", "012", "EMERGENCY", "WALK_IN", "WAITING", "SCHEDULED", "11:00"],
    [0, "11:30", "003", "FOLLOW_UP", "SCHEDULED", "IN_CONSULTATION", "SCHEDULED", "11:34"],
    [0, "12:00", "004", "CONSULTATION", "SCHEDULED", "CONFIRMED", "SCHEDULED", null],
    [0, "13:00", "005", "CONSULTATION", "SCHEDULED", "SCHEDULED", "SCHEDULED", null],
    [1, "09:00", "006", "CHECK_UP", "SCHEDULED", "SCHEDULED", "SCHEDULED", null],
    [1, "10:30", "007", "FOLLOW_UP", "SCHEDULED", "CONFIRMED", "SCHEDULED", null],
    [2, "14:00", "008", "CONSULTATION", "SCHEDULED", "SCHEDULED", "SCHEDULED", null],
    [3, "09:30", "009", "CHECK_UP", "SCHEDULED", "SCHEDULED", "SCHEDULED", null],
    [4, "11:00", "010", "FOLLOW_UP", "SCHEDULED", "SCHEDULED", "SCHEDULED", null],
  ];
  const appointments = fixtures.map(([offset, time, patientSuffix, type, source, status, , arrivalTime], index) => {
    const day = dateKey(now, offset);
    const date = localDateTimeToInstant(`${day}T${time}`);
    const arrivedAt = arrivalTime ? localDateTimeToInstant(`${day}T${arrivalTime}`) : null;
    const walkIn = source === "WALK_IN";
    return {
      id: `demo-appointment-${String(index + 1).padStart(3, "0")}`,
      patientId: `demo-patient-${patientSuffix}`,
      date: walkIn ? arrivedAt : date,
      type,
      source,
      status,
      arrivedAt,
      queuePriority: type === "EMERGENCY" && status === "WAITING",
      notes: `${seedMarker}; fictional clinic workflow example.`,
      createdAt: arrivedAt ?? date,
      updatedAt: now,
    };
  });
  return { patients, appointments };
}

async function openPrisma() {
  process.env.DATABASE_URL = demoDatabaseUrl;
  process.env.DATABASE_URL_POOLED = demoDatabaseUrl;
  const jiti = createJiti(import.meta.url, {
    alias: {
      "@": path.join(repoRoot, "src"),
      "server-only": path.join(repoRoot, "node_modules/next/dist/compiled/server-only/empty.js"),
    },
  });
  const { prisma } = await jiti.import("../src/lib/prisma.ts");
  return prisma;
}

async function seed() {
  applyExistingMigrations();
  const prisma = await openPrisma();
  const { patients, appointments } = buildFixtures(new Date());
  const hadCredentialsFile = existsSync(credentialsPath);
  const credentials = readDemoCredentials();
  try {
    await prisma.$transaction(async (tx) => {
      const existingUser = await tx.user.findUnique({ where: { id: demoUserId }, include: { accounts: true } });
      if (existingUser) {
        if (!hadCredentialsFile) throw new Error("Demo credentials are missing for the existing demo account; run demo:reset, then demo:seed to create a new one safely.");
        if (existingUser.email !== demoEmail || existingUser.name !== "Fictional Demo Cabinet" || existingUser.accounts.length !== 1 || existingUser.accounts[0].id !== demoAccountId || existingUser.accounts[0].providerId !== "credential") {
          throw new Error("A reserved demo account id belongs to another record; refusing to change it.");
        }
      } else {
        const createdAt = new Date();
        const passwordHash = await hashPassword(credentials.password);
        await tx.user.create({
          data: {
            id: demoUserId, name: "Fictional Demo Cabinet", email: demoEmail, emailVerified: true, createdAt, updatedAt: createdAt,
            accounts: { create: { id: demoAccountId, accountId: demoUserId, providerId: "credential", password: passwordHash, createdAt, updatedAt: createdAt } },
          },
        });
      }
      for (const patient of patients) {
        const existing = await tx.patient.findUnique({ where: { id: patient.id } });
        if (existing) {
          if (existing.fullName !== patient.fullName || existing.normalizedFullName !== patient.normalizedFullName || existing.normalizedPhone !== patient.normalizedPhone) {
            throw new Error(`Refusing to change an existing non-demo patient at reserved id ${patient.id}.`);
          }
        } else {
          await tx.patient.create({ data: patient });
        }
      }
      for (const appointment of appointments) {
        const existing = await tx.appointment.findUnique({ where: { id: appointment.id } });
        if (existing && !existing.notes?.startsWith(seedMarker)) {
          throw new Error(`Refusing to change an existing non-demo appointment at reserved id ${appointment.id}.`);
        }
        if (!existing) await tx.appointment.create({ data: appointment });
      }
    });
    if (!existsSync(credentialsPath)) writeFileSync(credentialsPath, JSON.stringify({ owner: seedMarker, email: demoEmail, password: credentials.password }, null, 2), { encoding: "utf8", mode: 0o600, flag: "wx" });
    console.log(`Verified ${patients.length} fictional demo patients and ${appointments.length} demo appointments in the separate PostgreSQL demo database; existing rows were left untouched.`);
    console.log(`Demo sign-in credentials are stored in the ignored local file ${path.relative(repoRoot, credentialsPath)}.`);
  } finally {
    await prisma.$disconnect();
  }
}

async function reset() {
  const credentials = existsSync(credentialsPath) ? readDemoCredentials() : null;
  const prisma = await openPrisma();
  try {
    await prisma.$transaction(async (tx) => {
      const demoAppointments = await tx.appointment.findMany({ where: { id: { startsWith: "demo-appointment-" } } });
      if (demoAppointments.some((appointment) => !appointment.notes?.startsWith(seedMarker))) {
        throw new Error("A reserved demo appointment id is owned by another record; refusing reset.");
      }
      const demoPatientIds = patientFixtures.map(([suffix]) => `demo-patient-${suffix}`);
      const demoPatients = await tx.patient.findMany({ where: { id: { in: demoPatientIds } }, include: { appointments: { select: { id: true, notes: true } } } });
      const expectedPatients = new Map(patientFixtures.map(([, fullName, phone]) => [`${fullName}|+${phone.replace(/\D/gu, "")}`, fullName]));
      if (demoPatients.some((patient) => !expectedPatients.has(`${patient.fullName}|${patient.normalizedPhone}`))) {
        throw new Error("A reserved demo patient id belongs to another record; refusing reset.");
      }
      if (demoPatients.some((patient) => patient.appointments.some((appointment) => !appointment.notes?.startsWith(seedMarker)))) {
        throw new Error("A demo patient is linked to a non-demo appointment; refusing reset.");
      }
      await tx.appointment.deleteMany({ where: { id: { in: demoAppointments.map(({ id }) => id) }, notes: { startsWith: seedMarker } } });
      await tx.patient.deleteMany({ where: { id: { in: demoPatients.map(({ id }) => id) }, appointments: { none: {} } } });
      const demoUser = await tx.user.findUnique({ where: { id: demoUserId }, include: { accounts: true } });
      if (demoUser && (demoUser.email !== demoEmail || demoUser.name !== "Fictional Demo Cabinet" || demoUser.accounts.length !== 1 || demoUser.accounts[0].id !== demoAccountId || demoUser.accounts[0].providerId !== "credential" || demoUser.accounts[0].accountId !== demoUserId)) {
        throw new Error("A reserved demo account id belongs to another record; refusing reset.");
      }
      if (demoUser) await tx.user.delete({ where: { id: demoUserId } });
    });
    if (credentials) unlinkSync(credentialsPath);
    console.log("Removed only marker-verified demo appointments and their unreferenced demo patients. The demo database and all other rows were kept.");
  } finally {
    await prisma.$disconnect();
  }
}

function readDemoCredentials() {
  if (!existsSync(credentialsPath)) return { email: demoEmail, password: randomBytes(36).toString("base64url") };
  const value = JSON.parse(readFileSync(credentialsPath, "utf8"));
  if (value.owner !== seedMarker || value.email !== demoEmail || typeof value.password !== "string" || value.password.length < 32) {
    throw new Error("Demo credentials file failed its ownership check; refusing to use or replace it.");
  }
  return value;
}

async function startDemoServer() {
  const nextCli = path.join(repoRoot, "node_modules", "next", "dist", "bin", "next");
  const child = await import("node:child_process");
  const port = process.env.DEMO_PORT ?? "3102";
  const server = child.spawn(process.execPath, [nextCli, "dev"], {
    cwd: repoRoot,
    env: { ...process.env, DATABASE_URL: demoDatabaseUrl, DATABASE_URL_POOLED: demoDatabaseUrl, BETTER_AUTH_URL: `http://localhost:${port}`, EMBER_DEMO_DIST_DIR: ".next-demo", PORT: port },
    stdio: "inherit",
  });
  process.on("SIGINT", () => server.kill("SIGINT"));
  process.on("SIGTERM", () => server.kill("SIGTERM"));
  server.on("error", (error) => { console.error(`Could not start demo server: ${error.message}`); process.exitCode = 1; });
  server.on("close", (code) => { process.exitCode = code ?? 0; });
}

const command = process.argv[2];
try {
  assertSafeEnvironment();
  if (command === "seed") await seed();
  else if (command === "reset") await reset();
  else if (command === "dev") await startDemoServer();
  else throw new Error("Usage: node scripts/demo-data.mjs <seed|reset|dev>");
} catch (error) {
  console.error(error instanceof Error ? error.message : "Demo data operation failed.");
  process.exitCode = 1;
}
