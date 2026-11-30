-- Enforce the clinic appointment lifecycle even for writes outside server actions.
CREATE TRIGGER "Appointment_status_transition_valid"
BEFORE UPDATE OF "status" ON "Appointment"
WHEN NEW."status" <> OLD."status"
  AND NOT (
    (OLD."status" = 'SCHEDULED' AND NEW."status" IN ('CONFIRMED', 'WAITING', 'CANCELLED', 'NO_SHOW')) OR
    (OLD."status" = 'CONFIRMED' AND NEW."status" IN ('WAITING', 'CANCELLED', 'NO_SHOW')) OR
    (OLD."status" = 'WAITING' AND NEW."status" IN ('IN_CONSULTATION', 'CANCELLED', 'LEFT')) OR
    (OLD."status" = 'IN_CONSULTATION' AND NEW."status" IN ('COMPLETED', 'LEFT'))
  )
BEGIN
  SELECT RAISE(ABORT, 'APPOINTMENT_STATUS_TRANSITION_INVALID');
END;
