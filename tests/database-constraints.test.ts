import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";

const migrationsDirectory = fileURLToPath(new URL("../prisma/migrations/", import.meta.url));
const migrations = readdirSync(migrationsDirectory, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .sort((left, right) => left.name.localeCompare(right.name))
  .map((entry) => readFileSync(`${migrationsDirectory}/${entry.name}/migration.sql`, "utf8"));

function makeDb() {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON;");
  for (const migration of migrations) db.exec(migration);
  db.prepare("INSERT INTO Patient (id, fullName, normalizedFullName, updatedAt) VALUES (?, ?, ?, ?)").run("p1", "Synthetic Person", "synthetic person", "2026-01-01T00:00:00.000Z");
  return db;
}

function appointment(db: DatabaseSync, id: string, date: string, extras: Record<string, unknown> = {}) {
  const values = {
    patientId: "p1", date, type: "CONSULTATION", source: "SCHEDULED", status: "SCHEDULED", arrivedAt: null,
    queuePriority: 0, ...extras,
  };
  db.prepare("INSERT INTO Appointment (id, patientId, date, type, source, status, arrivedAt, queuePriority, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .run(id, values.patientId, values.date, values.type, values.source, values.status, values.arrivedAt, values.queuePriority, "2026-01-01T00:00:00.000Z");
}

describe("SQLite business constraints", () => {
  it("rejects scheduled non-emergency overlap and permits adjacent 30-minute slots", () => {
    const db = makeDb();
    appointment(db, "a1", "2030-01-01T09:00:00.000Z");
    expect(() => appointment(db, "a2", "2030-01-01T09:29:59.000Z")).toThrow(/APPOINTMENT_SLOT_OVERLAP/);
    expect(() => appointment(db, "a3", "2030-01-01T09:30:00.000Z")).not.toThrow();
    db.close();
  });

  it("lets LEFT release the slot and does not reserve emergency or walk-in time", () => {
    const db = makeDb();
    appointment(db, "scheduled", "2030-01-01T09:00:00.000Z");
    db.prepare("UPDATE Appointment SET status = 'WAITING', arrivedAt = date WHERE id = 'scheduled'").run();
    db.prepare("UPDATE Appointment SET status = 'LEFT' WHERE id = 'scheduled'").run();
    expect(() => appointment(db, "next", "2030-01-01T09:10:00.000Z")).not.toThrow();
    expect(() => appointment(db, "emergency", "2030-01-01T09:10:00.000Z", { type: "EMERGENCY", source: "WALK_IN", status: "WAITING", arrivedAt: "2030-01-01T09:10:00.000Z" })).not.toThrow();
    db.close();
  });

  it("requires emergency visits to be walk-ins with matching arrival instants", () => {
    const db = makeDb();
    expect(() => appointment(db, "emergency-scheduled", "2030-01-01T09:00:00.000Z", { type: "EMERGENCY", source: "SCHEDULED" })).toThrow(/Appointment_emergency_walk_in/);
    expect(() => appointment(db, "walk-in-mismatch", "2030-01-01T09:00:00.000Z", { source: "WALK_IN", status: "WAITING", arrivedAt: "2030-01-01T09:01:00.000Z" })).toThrow(/Appointment_walk_in_arrival_matches_date/);
    db.close();
  });

  it("clears emergency priority when the patient leaves WAITING and blocks invalid priority", () => {
    const db = makeDb();
    appointment(db, "emergency", "2030-01-01T09:00:00.000Z", { type: "EMERGENCY", source: "WALK_IN", status: "WAITING", arrivedAt: "2030-01-01T09:00:00.000Z", queuePriority: 1 });
    db.prepare("UPDATE Appointment SET status = 'IN_CONSULTATION' WHERE id = 'emergency'").run();
    expect(db.prepare("SELECT queuePriority FROM Appointment WHERE id = 'emergency'").get()).toEqual({ queuePriority: 0 });
    expect(() => db.prepare("UPDATE Appointment SET queuePriority = 1 WHERE id = 'emergency'").run()).toThrow(/QUEUE_PRIORITY_REQUIRES_WAITING_EMERGENCY/);
    db.close();
  });

  it("orders prioritized emergency arrivals before earlier ordinary arrivals", () => {
    const db = makeDb();
    appointment(db, "ordinary", "2030-01-01T09:00:00.000Z", { type: "CONSULTATION", source: "WALK_IN", status: "WAITING", arrivedAt: "2030-01-01T09:00:00.000Z" });
    appointment(db, "emergency-normal", "2030-01-01T09:01:00.000Z", { type: "EMERGENCY", source: "WALK_IN", status: "WAITING", arrivedAt: "2030-01-01T09:01:00.000Z" });
    appointment(db, "emergency-priority", "2030-01-01T09:02:00.000Z", { type: "EMERGENCY", source: "WALK_IN", status: "WAITING", arrivedAt: "2030-01-01T09:02:00.000Z", queuePriority: 1 });
    const rows = db.prepare("SELECT id FROM Appointment WHERE status = 'WAITING' ORDER BY queuePriority DESC, arrivedAt ASC").all() as { id: string }[];
    expect(rows.map(({ id }) => id)).toEqual(["emergency-priority", "ordinary", "emergency-normal"]);
    db.close();
  });

  it("blocks archiving with active appointments, then allows it after LEFT and prevents new appointments", () => {
    const db = makeDb();
    appointment(db, "active", "2030-01-01T09:00:00.000Z");
    expect(() => db.prepare("UPDATE Patient SET archivedAt = ? WHERE id = 'p1'").run("2030-01-01T10:00:00.000Z")).toThrow(/PATIENT_HAS_ACTIVE_APPOINTMENTS/);
    db.prepare("UPDATE Appointment SET status = 'CANCELLED' WHERE id = 'active'").run();
    db.prepare("UPDATE Patient SET archivedAt = ? WHERE id = 'p1'").run("2030-01-01T10:00:00.000Z");
    expect(() => appointment(db, "after-archive", "2030-01-01T11:00:00.000Z")).toThrow(/PATIENT_ARCHIVED/);
    db.close();
  });

  it("permits only one appointment in consultation", () => {
    const db = makeDb();
    appointment(db, "first", "2030-01-01T09:00:00.000Z", { status: "IN_CONSULTATION", arrivedAt: "2030-01-01T09:00:00.000Z" });
    expect(() => appointment(db, "second", "2030-01-01T09:30:00.000Z", { status: "IN_CONSULTATION", arrivedAt: "2030-01-01T09:30:00.000Z" })).toThrow(/UNIQUE constraint failed/);
    db.close();
  });

  it("rejects invalid transitions and keeps terminal statuses final", () => {
    const db = makeDb();
    appointment(db, "scheduled", "2030-01-01T09:00:00.000Z");
    expect(() => db.prepare("UPDATE Appointment SET status = 'COMPLETED' WHERE id = 'scheduled'").run()).toThrow(/APPOINTMENT_STATUS_TRANSITION_INVALID/);
    db.prepare("UPDATE Appointment SET status = 'CANCELLED' WHERE id = 'scheduled'").run();
    expect(() => db.prepare("UPDATE Appointment SET status = 'SCHEDULED' WHERE id = 'scheduled'").run()).toThrow(/APPOINTMENT_STATUS_TRANSITION_INVALID/);
    db.close();
  });
});
