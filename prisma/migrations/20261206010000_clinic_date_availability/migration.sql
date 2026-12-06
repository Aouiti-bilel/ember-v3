CREATE TABLE "ClinicDateOverride" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "isOpen" BOOLEAN NOT NULL DEFAULT false,
    "opensAt" TEXT,
    "closesAt" TEXT,
    "breakStartsAt" TEXT,
    "breakEndsAt" TEXT,
    "label" TEXT,
    CONSTRAINT "ClinicDateOverride_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ClinicDateOverride_hours_valid" CHECK (
      (NOT "isOpen" AND "opensAt" IS NULL AND "closesAt" IS NULL)
      OR ("isOpen" AND "opensAt" IS NOT NULL AND "closesAt" IS NOT NULL AND "opensAt" < "closesAt")
    ),
    CONSTRAINT "ClinicDateOverride_break_valid" CHECK (
      ("breakStartsAt" IS NULL AND "breakEndsAt" IS NULL)
      OR ("breakStartsAt" IS NOT NULL AND "breakEndsAt" IS NOT NULL AND "breakStartsAt" < "breakEndsAt"
        AND "opensAt" IS NOT NULL AND "closesAt" IS NOT NULL AND "opensAt" <= "breakStartsAt" AND "breakEndsAt" <= "closesAt")
    )
);

CREATE UNIQUE INDEX "ClinicDateOverride_date_key" ON "ClinicDateOverride"("date");

CREATE TABLE "ClinicBlockedPeriod" (
    "id" TEXT NOT NULL,
    "startsAt" TIMESTAMPTZ(3) NOT NULL,
    "endsAt" TIMESTAMPTZ(3) NOT NULL,
    "label" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ClinicBlockedPeriod_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ClinicBlockedPeriod_range_valid" CHECK ("startsAt" < "endsAt")
);

CREATE INDEX "ClinicBlockedPeriod_startsAt_endsAt_idx" ON "ClinicBlockedPeriod"("startsAt", "endsAt");
