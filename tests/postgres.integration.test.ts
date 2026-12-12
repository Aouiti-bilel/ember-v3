import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomBytes, randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { prisma } from "@/lib/prisma";

const postgresTestEnabled = process.env.EMBER_PG_TEST === "1";
const suffix = randomUUID().replaceAll("-", "");
const patientIds = [`m5-${suffix}-patient-a`, `m5-${suffix}-patient-b`, `m5-${suffix}-patient-c`, `m5-${suffix}-patient-d`];
const appointmentIds = Array.from({ length: 14 }, (_, index) => `m5-${suffix}-appointment-${index}`);
const userId = `m5-${suffix}-user`;
const accountId = `m5-${suffix}-account`;
const email = `m5-${suffix}@example.test`;
let auth: ReturnType<typeof import("@/lib/auth").getAuth>;
let hasSyntheticRows = false;

async function expectRejected(operation: () => Promise<unknown>, expression: RegExp) {
  let failure: unknown;
  try {
    await operation();
  } catch (error) {
    failure = error;
  }
  expect(failure, `Expected the database to reject the operation (${expression}).`).toBeTruthy();
  const detail = failure instanceof Error ? `${failure.message} ${String(failure.cause ?? "")}` : String(failure);
  expect(detail).toMatch(expression);
}

describe.skipIf(!postgresTestEnabled)("isolated PostgreSQL schema and clinic workflows", () => {
  beforeAll(async () => {
    if (!process.env.DATABASE_URL || !process.env.DATABASE_URL_POOLED) throw new Error("PostgreSQL direct and runtime URLs are required.");
    process.env.BETTER_AUTH_SECRET = randomBytes(32).toString("base64url");
    process.env.BETTER_AUTH_URL = "http://localhost:3000";

    const authModule = await import("@/lib/auth");
    auth = authModule.getAuth();
    const now = new Date();
    await prisma.patient.createMany({
      data: [
        { id: patientIds[0], fullName: "Synthetic PostgreSQL Patient One", normalizedFullName: "synthetic postgresql patient one", createdAt: now, updatedAt: now },
        { id: patientIds[1], fullName: "Synthetic PostgreSQL Patient Two", normalizedFullName: "synthetic postgresql patient two", createdAt: now, updatedAt: now },
        { id: patientIds[2], fullName: "Synthetic PostgreSQL Patient Three", normalizedFullName: "synthetic postgresql patient three", createdAt: now, updatedAt: now },
        { id: patientIds[3], fullName: "Synthetic PostgreSQL Patient Four", normalizedFullName: "synthetic postgresql patient four", createdAt: now, updatedAt: now },
      ],
    });
    hasSyntheticRows = true;
    await prisma.user.create({
      data: {
        id: userId,
        name: "Synthetic PostgreSQL Cabinet",
        email,
        emailVerified: true,
        accounts: { create: { id: accountId, accountId: userId, providerId: "credential", password: await hashPassword("M5-Synthetic-Auth-Password-Only-2026!") } },
      },
    });
  });

  afterAll(async () => {
    if (hasSyntheticRows) {
      await prisma.appointment.deleteMany({ where: { id: { startsWith: `m5-${suffix}-` } } });
      await prisma.clinicBlockedPeriod.deleteMany({ where: { id: { startsWith: `m5-${suffix}-` } } });
      await prisma.clinicDateOverride.deleteMany({ where: { id: { startsWith: `m5-${suffix}-` } } });
      await prisma.patient.deleteMany({ where: { id: { in: patientIds } } });
      await prisma.user.deleteMany({ where: { id: userId } });
    }
    await prisma.$disconnect();
  });

  it("preserves appointment overlap, lifecycle, waiting, and one-consultation rules", async () => {
    const now = new Date();
    const base = new Date(Date.now() + 86_400_000);
    const scheduled = (id: string, offsetMinutes: number, patientId = patientIds[0]) => ({
      id, patientId, date: new Date(base.getTime() + offsetMinutes * 60_000), type: "CONSULTATION" as const,
      source: "SCHEDULED" as const, status: "SCHEDULED" as const, createdAt: now, updatedAt: now,
    });
    await prisma.appointment.create({ data: scheduled(appointmentIds[0], 0) });
    await expectRejected(() => prisma.appointment.create({ data: scheduled(appointmentIds[1], 20) }), /overlap|exclusion|constraint/i);
    await prisma.appointment.create({ data: scheduled(appointmentIds[2], 30, patientIds[1]) });
    await expectRejected(
      () => prisma.appointment.update({ where: { id: appointmentIds[0] }, data: { status: "COMPLETED" } }),
      /APPOINTMENT_STATUS_TRANSITION_INVALID/i,
    );

    const arrivedAt = new Date(base.getTime() + 60 * 60_000);
    await prisma.appointment.update({ where: { id: appointmentIds[0] }, data: { status: "CONFIRMED" } });
    await prisma.appointment.update({ where: { id: appointmentIds[0] }, data: { status: "WAITING", arrivedAt } });
    await prisma.appointment.update({ where: { id: appointmentIds[0] }, data: { status: "IN_CONSULTATION" } });
    await expectRejected(
      () => prisma.appointment.create({ data: { ...scheduled(appointmentIds[3], 90), status: "IN_CONSULTATION", arrivedAt } }),
      /unique|constraint/i,
    );
    await prisma.appointment.update({ where: { id: appointmentIds[0] }, data: { status: "COMPLETED" } });
  });

  it("preserves patient archive and arrival/emergency invariants", async () => {
    const now = new Date();
    const base = new Date(Date.now() + 2 * 86_400_000);
    const activeId = appointmentIds[4];
    await prisma.appointment.create({
      data: { id: activeId, patientId: patientIds[3], date: base, type: "CONSULTATION", source: "SCHEDULED", status: "SCHEDULED", createdAt: now, updatedAt: now },
    });
    await expectRejected(() => prisma.patient.update({ where: { id: patientIds[3] }, data: { archivedAt: now } }), /PATIENT_HAS_ACTIVE_APPOINTMENTS/i);
    await prisma.appointment.update({ where: { id: activeId }, data: { status: "CANCELLED" } });
    await prisma.patient.update({ where: { id: patientIds[3] }, data: { archivedAt: now } });
    await expectRejected(
      () => prisma.appointment.create({ data: { id: appointmentIds[5], patientId: patientIds[3], date: base, type: "CONSULTATION", source: "SCHEDULED", status: "SCHEDULED", createdAt: now, updatedAt: now } }),
      /PATIENT_ARCHIVED/i,
    );
    await expectRejected(
      () => prisma.appointment.create({ data: { id: appointmentIds[6], patientId: patientIds[2], date: base, type: "EMERGENCY", source: "SCHEDULED", status: "SCHEDULED", createdAt: now, updatedAt: now } }),
      /Appointment_emergency_walk_in|constraint/i,
    );
    await expectRejected(
      () => prisma.appointment.create({ data: { id: appointmentIds[7], patientId: patientIds[2], date: base, arrivedAt: new Date(base.getTime() + 60_000), type: "CONSULTATION", source: "WALK_IN", status: "SCHEDULED", createdAt: now, updatedAt: now } }),
      /Appointment_walk_in_arrival_matches_date|constraint/i,
    );
    await expectRejected(() => prisma.clinicDaySchedule.create({ data: { id: `m5-${suffix}-schedule`, weekday: 0 } }), /ClinicDaySchedule_weekday_valid|constraint/i);

    const emergencyArrival = new Date(base.getTime() + 4 * 60 * 60_000);
    await prisma.appointment.create({
      data: { id: `m5-${suffix}-emergency`, patientId: patientIds[2], date: emergencyArrival, arrivedAt: emergencyArrival, type: "EMERGENCY", source: "WALK_IN", status: "WAITING", queuePriority: true, createdAt: now, updatedAt: now },
    });
    await prisma.appointment.update({ where: { id: `m5-${suffix}-emergency` }, data: { status: "IN_CONSULTATION" } });
    expect((await prisma.appointment.findUniqueOrThrow({ where: { id: `m5-${suffix}-emergency` } })).queuePriority).toBe(false);
    await prisma.appointment.update({ where: { id: `m5-${suffix}-emergency` }, data: { status: "COMPLETED" } });
    await prisma.patient.update({ where: { id: patientIds[3] }, data: { archivedAt: null } });
  });

  it("stores appointment durations independently from the clinic default and enforces concurrent overlap", async () => {
    const now = new Date();
    const base = new Date(Date.now() + 5 * 86_400_000);
    const settings = await prisma.clinicSettings.findUniqueOrThrow({ where: { id: "clinic" } });
    expect(settings.appointmentDurationMinutes).toBe(30);
    const existing = await prisma.appointment.create({ data: {
      id: appointmentIds[8], patientId: patientIds[0], date: base, durationMinutes: 30,
      type: "CONSULTATION", source: "SCHEDULED", status: "SCHEDULED", createdAt: now, updatedAt: now,
    } });
    await expectRejected(() => prisma.appointment.create({ data: {
      id: `m5-${suffix}-pending-overlap`, patientId: patientIds[2], date: base, durationMinutes: 30,
      type: "CONSULTATION", source: "SCHEDULED", status: "SCHEDULED", createdAt: now, updatedAt: now,
    } }), /overlap|exclusion|constraint/i);
    await prisma.clinicSettings.update({ where: { id: "clinic" }, data: { appointmentDurationMinutes: 90 } });
    expect((await prisma.appointment.findUniqueOrThrow({ where: { id: existing.id } })).durationMinutes).toBe(30);
    await prisma.appointment.create({ data: {
      id: appointmentIds[9], patientId: patientIds[1], date: new Date(base.getTime() + 30 * 60_000), durationMinutes: 90,
      type: "CONSULTATION", source: "SCHEDULED", status: "SCHEDULED", createdAt: now, updatedAt: now,
    } });
    await expectRejected(() => prisma.appointment.create({ data: {
      id: appointmentIds[10], patientId: patientIds[2], date: new Date(base.getTime() + 60 * 60_000), durationMinutes: 20,
      type: "CONSULTATION", source: "SCHEDULED", status: "SCHEDULED", createdAt: now, updatedAt: now,
    } }), /overlap|exclusion|constraint/i);
    await expectRejected(() => prisma.appointment.update({ where: { id: appointmentIds[8] }, data: { date: new Date(base.getTime() + 45 * 60_000) } }), /overlap|exclusion|constraint/i);

    const concurrentStart = new Date(base.getTime() + 4 * 60 * 60_000);
    const attempts = await Promise.allSettled([0, 1].map((index) => prisma.appointment.create({ data: {
      id: appointmentIds[11 + index], patientId: patientIds[index], date: concurrentStart, durationMinutes: 90,
      type: "CONSULTATION", source: "SCHEDULED", status: "SCHEDULED", createdAt: now, updatedAt: now,
    } })));
    expect(attempts.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(attempts.filter((result) => result.status === "rejected")).toHaveLength(1);
    await prisma.appointment.update({ where: { id: appointmentIds[9] }, data: { status: "CANCELLED" } });
    await prisma.appointment.create({ data: {
      id: appointmentIds[13], patientId: patientIds[3], date: new Date(base.getTime() + 60 * 60_000), durationMinutes: 20,
      type: "CONSULTATION", source: "SCHEDULED", status: "SCHEDULED", createdAt: now, updatedAt: now,
    } });
    await prisma.clinicSettings.update({ where: { id: "clinic" }, data: { appointmentDurationMinutes: 30 } });
    expect((await prisma.appointment.findUniqueOrThrow({ where: { id: appointmentIds[9] } })).durationMinutes).toBe(90);
    await prisma.appointment.update({ where: { id: appointmentIds[8] }, data: { date: new Date(base.getTime() + 10 * 60 * 60_000) } });
    expect((await prisma.appointment.findUniqueOrThrow({ where: { id: appointmentIds[8] } })).durationMinutes).toBe(30);
  });

  it("stores date exceptions and rejects invalid blocked-period ranges", async () => {
    const date = new Date("2040-01-02T00:00:00.000Z");
    await prisma.clinicDateOverride.create({ data: { id: `m5-${suffix}-holiday`, date, isOpen: false, label: "Synthetic holiday" } });
    expect(await prisma.clinicDateOverride.findUnique({ where: { date } })).toMatchObject({ isOpen: false, label: "Synthetic holiday" });
    await expectRejected(() => prisma.clinicBlockedPeriod.create({ data: {
      id: `m5-${suffix}-invalid-block`, startsAt: new Date("2040-01-02T12:00:00.000Z"), endsAt: new Date("2040-01-02T11:00:00.000Z"),
    } }), /ClinicBlockedPeriod_range_valid|constraint/i);
  });

  it("signs into Better Auth, validates the database-backed session, and signs out", async () => {
    const password = "M5-Synthetic-Auth-Password-Only-2026!";
    const signIn = await auth.handler(new Request("http://localhost:3000/api/auth/sign-in/email", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3000" },
      body: JSON.stringify({ email, password, rememberMe: true }),
    }));
    expect(signIn.status).toBe(200);
    const cookie = signIn.headers.getSetCookie().map((value) => value.split(";", 1)[0]).join("; ");
    expect(cookie).toMatch(/session_token=/);
    expect((await auth.api.getSession({ headers: new Headers({ cookie }) }))?.user.email).toBe(email);
    const signOut = await auth.handler(new Request("http://localhost:3000/api/auth/sign-out", { method: "POST", headers: { cookie, origin: "http://localhost:3000" } }));
    expect(signOut.status).toBe(200);
    expect(await auth.api.getSession({ headers: new Headers({ cookie }) })).toBeNull();
  });
});
