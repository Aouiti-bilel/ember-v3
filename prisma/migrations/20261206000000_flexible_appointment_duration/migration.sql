ALTER TABLE "Appointment"
  ADD COLUMN "durationMinutes" INTEGER NOT NULL DEFAULT 30,
  ADD CONSTRAINT "Appointment_duration_minutes_valid" CHECK ("durationMinutes" BETWEEN 5 AND 240);

CREATE TABLE "ClinicSettings" (
  "id" TEXT NOT NULL DEFAULT 'clinic',
  "appointmentDurationMinutes" INTEGER NOT NULL DEFAULT 30,
  CONSTRAINT "ClinicSettings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ClinicSettings_singleton" CHECK ("id" = 'clinic'),
  CONSTRAINT "ClinicSettings_appointment_duration_valid" CHECK ("appointmentDurationMinutes" BETWEEN 5 AND 240)
);

INSERT INTO "ClinicSettings" ("id", "appointmentDurationMinutes") VALUES ('clinic', 30);

ALTER TABLE "Appointment" DROP CONSTRAINT "Appointment_no_overlap";
ALTER TABLE "Appointment"
  ADD CONSTRAINT "Appointment_no_overlap"
  EXCLUDE USING gist (
    tsrange(("date" AT TIME ZONE 'UTC'), ("date" AT TIME ZONE 'UTC') + ("durationMinutes" * INTERVAL '1 minute'), '[)') WITH &&
  )
  WHERE ("source" = 'SCHEDULED' AND "type" <> 'EMERGENCY'
    AND "status" IN ('SCHEDULED', 'CONFIRMED', 'WAITING', 'IN_CONSULTATION'));
