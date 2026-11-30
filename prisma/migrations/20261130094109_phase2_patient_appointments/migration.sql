-- CreateTable
CREATE TABLE "Patient" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "fullName" TEXT NOT NULL,
    "normalizedFullName" TEXT NOT NULL,
    "phone" TEXT,
    "normalizedPhone" TEXT,
    "email" TEXT,
    "address" TEXT,
    "dateOfBirth" TEXT,
    "archivedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Patient_fullName_nonempty" CHECK (length(trim("fullName")) > 0)
);

-- CreateTable
CREATE TABLE "Appointment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "type" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'SCHEDULED',
    "status" TEXT NOT NULL DEFAULT 'SCHEDULED',
    "arrivedAt" DATETIME,
    "queuePriority" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Appointment_type_valid" CHECK ("type" IN ('CONSULTATION', 'FOLLOW_UP', 'CHECK_UP', 'EMERGENCY')),
    CONSTRAINT "Appointment_source_valid" CHECK ("source" IN ('SCHEDULED', 'WALK_IN')),
    CONSTRAINT "Appointment_status_valid" CHECK ("status" IN ('SCHEDULED', 'CONFIRMED', 'WAITING', 'IN_CONSULTATION', 'COMPLETED', 'CANCELLED', 'NO_SHOW', 'LEFT')),
    CONSTRAINT "Appointment_emergency_walk_in" CHECK ("type" <> 'EMERGENCY' OR "source" = 'WALK_IN'),
    CONSTRAINT "Appointment_walk_in_arrival_matches_date" CHECK ("source" <> 'WALK_IN' OR ("arrivedAt" IS NOT NULL AND "date" = "arrivedAt")),
    CONSTRAINT "Appointment_arrival_required_for_arrived_states" CHECK ("status" NOT IN ('WAITING', 'IN_CONSULTATION', 'COMPLETED', 'LEFT') OR "arrivedAt" IS NOT NULL),
    CONSTRAINT "Appointment_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ClinicDaySchedule" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "weekday" INTEGER NOT NULL,
    "isOpen" BOOLEAN NOT NULL DEFAULT false,
    "opensAt" TEXT,
    "closesAt" TEXT,
    "breakStartsAt" TEXT,
    "breakEndsAt" TEXT,
    CONSTRAINT "ClinicDaySchedule_weekday_valid" CHECK ("weekday" BETWEEN 1 AND 7),
    CONSTRAINT "ClinicDaySchedule_opening_hours_valid" CHECK ("isOpen" = 0 OR ("opensAt" IS NOT NULL AND "closesAt" IS NOT NULL AND "opensAt" < "closesAt")),
    CONSTRAINT "ClinicDaySchedule_break_pair_valid" CHECK (("breakStartsAt" IS NULL AND "breakEndsAt" IS NULL) OR ("breakStartsAt" IS NOT NULL AND "breakEndsAt" IS NOT NULL AND "breakStartsAt" < "breakEndsAt" AND "opensAt" IS NOT NULL AND "closesAt" IS NOT NULL AND "opensAt" <= "breakStartsAt" AND "breakEndsAt" <= "closesAt"))
);

-- CreateIndex
CREATE INDEX "Patient_normalizedPhone_idx" ON "Patient"("normalizedPhone");

-- CreateIndex
CREATE INDEX "Patient_normalizedFullName_dateOfBirth_idx" ON "Patient"("normalizedFullName", "dateOfBirth");

-- CreateIndex
CREATE INDEX "Patient_archivedAt_normalizedFullName_idx" ON "Patient"("archivedAt", "normalizedFullName");

-- CreateIndex
CREATE INDEX "Appointment_date_status_idx" ON "Appointment"("date", "status");

-- CreateIndex
CREATE INDEX "Appointment_source_type_status_date_idx" ON "Appointment"("source", "type", "status", "date");

-- CreateIndex
CREATE INDEX "Appointment_status_queuePriority_arrivedAt_idx" ON "Appointment"("status", "queuePriority", "arrivedAt");

-- CreateIndex
CREATE INDEX "Appointment_patientId_date_idx" ON "Appointment"("patientId", "date");

-- One doctor and one consultation room permit only one active consultation.
CREATE UNIQUE INDEX "Appointment_one_in_consultation" ON "Appointment"("status") WHERE "status" = 'IN_CONSULTATION';
CREATE UNIQUE INDEX "ClinicDaySchedule_weekday_key" ON "ClinicDaySchedule"("weekday");

-- A scheduled, non-emergency appointment reserves [date, date + 30 minutes).
-- Walk-ins, emergencies, and terminal statuses do not reserve calendar time.
CREATE TRIGGER "Appointment_no_overlap_insert"
BEFORE INSERT ON "Appointment"
WHEN NEW."source" = 'SCHEDULED'
  AND NEW."type" <> 'EMERGENCY'
  AND NEW."status" IN ('SCHEDULED', 'CONFIRMED', 'WAITING', 'IN_CONSULTATION')
BEGIN
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM "Appointment" AS existing
    WHERE existing."source" = 'SCHEDULED'
      AND existing."type" <> 'EMERGENCY'
      AND existing."status" IN ('SCHEDULED', 'CONFIRMED', 'WAITING', 'IN_CONSULTATION')
      AND julianday(NEW."date") < julianday(existing."date", '+30 minutes')
      AND julianday(NEW."date", '+30 minutes') > julianday(existing."date")
  ) THEN RAISE(ABORT, 'APPOINTMENT_SLOT_OVERLAP') END;
END;

CREATE TRIGGER "Appointment_no_overlap_update"
BEFORE UPDATE OF "date", "source", "type", "status" ON "Appointment"
WHEN NEW."source" = 'SCHEDULED'
  AND NEW."type" <> 'EMERGENCY'
  AND NEW."status" IN ('SCHEDULED', 'CONFIRMED', 'WAITING', 'IN_CONSULTATION')
BEGIN
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM "Appointment" AS existing
    WHERE existing."id" <> NEW."id"
      AND existing."source" = 'SCHEDULED'
      AND existing."type" <> 'EMERGENCY'
      AND existing."status" IN ('SCHEDULED', 'CONFIRMED', 'WAITING', 'IN_CONSULTATION')
      AND julianday(NEW."date") < julianday(existing."date", '+30 minutes')
      AND julianday(NEW."date", '+30 minutes') > julianday(existing."date")
  ) THEN RAISE(ABORT, 'APPOINTMENT_SLOT_OVERLAP') END;
END;

-- Archived patients retain their history but cannot acquire new appointments.
CREATE TRIGGER "Patient_archive_requires_terminal_appointments"
BEFORE UPDATE OF "archivedAt" ON "Patient"
WHEN OLD."archivedAt" IS NULL AND NEW."archivedAt" IS NOT NULL
BEGIN
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM "Appointment"
    WHERE "patientId" = NEW."id"
      AND "status" NOT IN ('COMPLETED', 'CANCELLED', 'NO_SHOW', 'LEFT')
  ) THEN RAISE(ABORT, 'PATIENT_HAS_ACTIVE_APPOINTMENTS') END;
END;

CREATE TRIGGER "Appointment_patient_must_be_active_insert"
BEFORE INSERT ON "Appointment"
WHEN EXISTS (SELECT 1 FROM "Patient" WHERE "id" = NEW."patientId" AND "archivedAt" IS NOT NULL)
BEGIN
  SELECT RAISE(ABORT, 'PATIENT_ARCHIVED');
END;

CREATE TRIGGER "Appointment_patient_must_be_active_update"
BEFORE UPDATE OF "patientId" ON "Appointment"
WHEN EXISTS (SELECT 1 FROM "Patient" WHERE "id" = NEW."patientId" AND "archivedAt" IS NOT NULL)
BEGIN
  SELECT RAISE(ABORT, 'PATIENT_ARCHIVED');
END;

-- Priority is permitted only for an emergency currently waiting; status changes clear it.
CREATE TRIGGER "Appointment_priority_insert_valid"
BEFORE INSERT ON "Appointment"
WHEN NEW."queuePriority" = 1 AND (NEW."type" <> 'EMERGENCY' OR NEW."status" <> 'WAITING')
BEGIN
  SELECT RAISE(ABORT, 'QUEUE_PRIORITY_REQUIRES_WAITING_EMERGENCY');
END;

CREATE TRIGGER "Appointment_priority_update_valid"
BEFORE UPDATE OF "queuePriority" ON "Appointment"
WHEN NEW."queuePriority" = 1 AND (NEW."type" <> 'EMERGENCY' OR NEW."status" <> 'WAITING')
BEGIN
  SELECT RAISE(ABORT, 'QUEUE_PRIORITY_REQUIRES_WAITING_EMERGENCY');
END;

CREATE TRIGGER "Appointment_clear_priority_on_status_change"
AFTER UPDATE OF "status" ON "Appointment"
WHEN NEW."status" <> 'WAITING' AND OLD."queuePriority" = 1
BEGIN
  UPDATE "Appointment" SET "queuePriority" = 0 WHERE "id" = NEW."id";
END;
