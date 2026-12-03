-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "AppointmentType" AS ENUM ('CONSULTATION', 'FOLLOW_UP', 'CHECK_UP', 'EMERGENCY');

-- CreateEnum
CREATE TYPE "AppointmentSource" AS ENUM ('SCHEDULED', 'WALK_IN');

-- CreateEnum
CREATE TYPE "AppointmentStatus" AS ENUM ('SCHEDULED', 'CONFIRMED', 'WAITING', 'IN_CONSULTATION', 'COMPLETED', 'CANCELLED', 'NO_SHOW', 'LEFT');

-- CreateTable
CREATE TABLE "Patient" (
    "id" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "normalizedFullName" TEXT NOT NULL,
    "phone" TEXT,
    "normalizedPhone" TEXT,
    "email" TEXT,
    "address" TEXT,
    "dateOfBirth" TEXT,
    "archivedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Patient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Appointment" (
    "id" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "date" TIMESTAMPTZ(3) NOT NULL,
    "type" "AppointmentType" NOT NULL,
    "source" "AppointmentSource" NOT NULL DEFAULT 'SCHEDULED',
    "status" "AppointmentStatus" NOT NULL DEFAULT 'SCHEDULED',
    "arrivedAt" TIMESTAMPTZ(3),
    "queuePriority" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Appointment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClinicDaySchedule" (
    "id" TEXT NOT NULL,
    "weekday" INTEGER NOT NULL,
    "isOpen" BOOLEAN NOT NULL DEFAULT false,
    "opensAt" TEXT,
    "closesAt" TEXT,
    "breakStartsAt" TEXT,
    "breakEndsAt" TEXT,

    CONSTRAINT "ClinicDaySchedule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "image" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "token" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "userId" TEXT NOT NULL,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Account" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" TIMESTAMPTZ(3),
    "refreshTokenExpiresAt" TIMESTAMPTZ(3),
    "scope" TEXT,
    "password" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Verification" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Verification_pkey" PRIMARY KEY ("id")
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

-- CreateIndex
CREATE UNIQUE INDEX "ClinicDaySchedule_weekday_key" ON "ClinicDaySchedule"("weekday");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Session_token_key" ON "Session"("token");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "Account_userId_idx" ON "Account"("userId");

-- CreateIndex
CREATE INDEX "Verification_identifier_idx" ON "Verification"("identifier");

-- AddForeignKey
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Account" ADD CONSTRAINT "Account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Enforce clinic domain invariants as PostgreSQL constraints and triggers.
ALTER TABLE "Patient"
  ADD CONSTRAINT "Patient_fullName_nonempty" CHECK (length(btrim("fullName")) > 0);

ALTER TABLE "Appointment"
  ADD CONSTRAINT "Appointment_emergency_walk_in" CHECK ("type" <> 'EMERGENCY' OR "source" = 'WALK_IN'),
  ADD CONSTRAINT "Appointment_walk_in_arrival_matches_date" CHECK ("source" <> 'WALK_IN' OR ("arrivedAt" IS NOT NULL AND "date" = "arrivedAt")),
  ADD CONSTRAINT "Appointment_arrival_required_for_arrived_states" CHECK ("status" NOT IN ('WAITING', 'IN_CONSULTATION', 'COMPLETED', 'LEFT') OR "arrivedAt" IS NOT NULL);

ALTER TABLE "ClinicDaySchedule"
  ADD CONSTRAINT "ClinicDaySchedule_weekday_valid" CHECK ("weekday" BETWEEN 1 AND 7),
  ADD CONSTRAINT "ClinicDaySchedule_opening_hours_valid" CHECK (NOT "isOpen" OR ("opensAt" IS NOT NULL AND "closesAt" IS NOT NULL AND "opensAt" < "closesAt")),
  ADD CONSTRAINT "ClinicDaySchedule_break_pair_valid" CHECK (
    ("breakStartsAt" IS NULL AND "breakEndsAt" IS NULL)
    OR ("breakStartsAt" IS NOT NULL AND "breakEndsAt" IS NOT NULL AND "breakStartsAt" < "breakEndsAt"
      AND "opensAt" IS NOT NULL AND "closesAt" IS NOT NULL AND "opensAt" <= "breakStartsAt" AND "breakEndsAt" <= "closesAt")
  );

-- One doctor and one consultation room permit a single active consultation.
CREATE UNIQUE INDEX "Appointment_one_in_consultation"
  ON "Appointment" ("status") WHERE "status" = 'IN_CONSULTATION';

-- A GiST exclusion constraint rejects overlapping scheduled 30-minute slots,
-- including concurrent inserts. Walk-ins, emergencies and terminal states do not reserve time.
ALTER TABLE "Appointment"
  ADD CONSTRAINT "Appointment_no_overlap"
  EXCLUDE USING gist (tsrange(("date" AT TIME ZONE 'UTC'), ("date" AT TIME ZONE 'UTC') + INTERVAL '30 minutes', '[)') WITH &&)
  WHERE ("source" = 'SCHEDULED' AND "type" <> 'EMERGENCY'
    AND "status" IN ('SCHEDULED', 'CONFIRMED', 'WAITING', 'IN_CONSULTATION'));

CREATE FUNCTION "validate_appointment_status_transition"() RETURNS trigger AS $$
BEGIN
  IF NEW."status" <> OLD."status" AND NOT (
    (OLD."status" = 'SCHEDULED' AND NEW."status" IN ('CONFIRMED', 'WAITING', 'CANCELLED', 'NO_SHOW')) OR
    (OLD."status" = 'CONFIRMED' AND NEW."status" IN ('WAITING', 'CANCELLED', 'NO_SHOW')) OR
    (OLD."status" = 'WAITING' AND NEW."status" IN ('IN_CONSULTATION', 'CANCELLED', 'LEFT')) OR
    (OLD."status" = 'IN_CONSULTATION' AND NEW."status" IN ('COMPLETED', 'LEFT'))
  ) THEN
    RAISE EXCEPTION 'APPOINTMENT_STATUS_TRANSITION_INVALID' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "Appointment_status_transition_valid"
  BEFORE UPDATE OF "status" ON "Appointment"
  FOR EACH ROW EXECUTE FUNCTION "validate_appointment_status_transition"();

CREATE FUNCTION "validate_patient_archive"() RETURNS trigger AS $$
BEGIN
  IF OLD."archivedAt" IS NULL AND NEW."archivedAt" IS NOT NULL AND EXISTS (
    SELECT 1 FROM "Appointment"
    WHERE "patientId" = NEW."id" AND "status" NOT IN ('COMPLETED', 'CANCELLED', 'NO_SHOW', 'LEFT')
  ) THEN
    RAISE EXCEPTION 'PATIENT_HAS_ACTIVE_APPOINTMENTS' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "Patient_archive_requires_terminal_appointments"
  BEFORE UPDATE OF "archivedAt" ON "Patient"
  FOR EACH ROW EXECUTE FUNCTION "validate_patient_archive"();

CREATE FUNCTION "validate_appointment_patient_active"() RETURNS trigger AS $$
DECLARE patient_archived_at TIMESTAMPTZ(3);
BEGIN
  SELECT "archivedAt" INTO patient_archived_at
  FROM "Patient" WHERE "id" = NEW."patientId" FOR SHARE;
  IF FOUND AND patient_archived_at IS NOT NULL THEN
    RAISE EXCEPTION 'PATIENT_ARCHIVED' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "Appointment_patient_must_be_active_insert"
  BEFORE INSERT ON "Appointment"
  FOR EACH ROW EXECUTE FUNCTION "validate_appointment_patient_active"();

CREATE TRIGGER "Appointment_patient_must_be_active_update"
  BEFORE UPDATE OF "patientId" ON "Appointment"
  FOR EACH ROW EXECUTE FUNCTION "validate_appointment_patient_active"();

CREATE FUNCTION "validate_appointment_priority"() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW."status" <> OLD."status" AND OLD."queuePriority" THEN
    NEW."queuePriority" := false;
  END IF;
  IF NEW."queuePriority" AND (NEW."type" <> 'EMERGENCY' OR NEW."status" <> 'WAITING') THEN
    RAISE EXCEPTION 'QUEUE_PRIORITY_REQUIRES_WAITING_EMERGENCY' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "Appointment_priority_insert_valid"
  BEFORE INSERT ON "Appointment"
  FOR EACH ROW EXECUTE FUNCTION "validate_appointment_priority"();

CREATE TRIGGER "Appointment_priority_update_valid"
  BEFORE UPDATE OF "type", "status", "queuePriority" ON "Appointment"
  FOR EACH ROW EXECUTE FUNCTION "validate_appointment_priority"();
