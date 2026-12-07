import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifestPath = path.join(root, "test-results", "production-calendar", "full-booked-2026-12-14-manifest.json");
const owner = "EMBER_CALENDAR_STRESS_20261214_V1";
const apply = process.argv.includes("--apply") && process.argv.includes("--confirm-delete");

if (!existsSync(manifestPath)) throw new Error("Stress-test manifest is missing; refusing cleanup.");
if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL to the same clinic database used for generation; its value will not be printed.");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
if (manifest.owner !== owner || manifest.date !== "2026-12-14" || !Array.isArray(manifest.patients) || !Array.isArray(manifest.appointments)) throw new Error("Manifest ownership check failed; refusing cleanup.");
if (manifest.patients.length !== 16 || manifest.appointments.length !== manifest.expectedTimes?.length || manifest.expectedTimes.length !== 16) throw new Error("Manifest is incomplete; refusing cleanup.");
const patientById = new Map(manifest.patients.map((patient) => [patient.id, patient]));
const appointmentsById = new Map(manifest.appointments.map((appointment) => [appointment.id, appointment]));
if (patientById.size !== 16 || appointmentsById.size !== 16) throw new Error("Manifest contains duplicate record IDs; refusing cleanup.");
if (manifest.appointments.some((appointment) => !patientById.has(appointment.patientId) || appointment.notesMarker !== `${owner}|${appointment.dateTime}`)) throw new Error("Appointment ownership mapping failed; refusing cleanup.");

process.env.DATABASE_URL_POOLED ??= process.env.DATABASE_URL;
const jiti = createJiti(import.meta.url, {
  alias: {
    "@": path.join(root, "src"),
    "server-only": path.join(root, "node_modules", "next", "dist", "compiled", "server-only", "empty.js"),
  },
});
const { prisma } = await jiti.import("../src/lib/prisma.ts");
try {
  await prisma.$transaction(async (tx) => {
    const appointments = await tx.appointment.findMany({ where: { id: { in: [...appointmentsById.keys()] } }, select: { id: true, patientId: true, notes: true, source: true, type: true } });
    for (const appointment of appointments) {
      const expected = appointmentsById.get(appointment.id);
      if (!expected || appointment.notes !== expected.notesMarker || appointment.patientId !== expected.patientId || appointment.source !== "SCHEDULED" || appointment.type === "EMERGENCY") {
        throw new Error(`Appointment ${appointment.id} no longer matches its test ownership record; refusing all cleanup.`);
      }
    }
    const patients = await tx.patient.findMany({ where: { id: { in: [...patientById.keys()] } }, include: { appointments: { select: { id: true } } } });
    for (const patient of patients) {
      const expected = patientById.get(patient.id);
      if (!expected || patient.fullName !== expected.fullName || patient.email !== expected.email || !patient.fullName.startsWith("TEST_PATIENT_202612_")) {
        throw new Error(`Patient ${patient.id} no longer matches its test ownership record; refusing all cleanup.`);
      }
      if (patient.appointments.some(({ id }) => !appointmentsById.has(id))) {
        throw new Error(`Patient ${patient.id} has an appointment outside this test; refusing all cleanup.`);
      }
    }
    console.log(JSON.stringify({ mode: apply ? "delete" : "dry-run", appointmentsToDelete: appointments.map(({ id }) => id), patientsToDelete: patients.map(({ id }) => id), missingAppointments: appointmentsById.size - appointments.length, missingPatients: patientById.size - patients.length }));
    if (!apply) return;
    await tx.appointment.deleteMany({ where: { id: { in: appointments.map(({ id }) => id) }, notes: { startsWith: owner } } });
    await tx.patient.deleteMany({ where: { id: { in: patients.map(({ id }) => id) }, fullName: { startsWith: "TEST_PATIENT_202612_" }, appointments: { none: {} } } });
  });
  if (apply) console.log("Removed only manifest-owned stress-test appointments and patients. No other records were targeted.");
} finally {
  await prisma.$disconnect();
}
