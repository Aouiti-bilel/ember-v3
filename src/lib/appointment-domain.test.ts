import { describe, expect, it } from "vitest";
import { AppointmentStatus } from "@/generated/prisma/enums";
import { appointmentFitsWorkingHours, appointmentInputSchema, canTransitionAppointment, clinicWeekday, instantToLocalDateTime, localDateTimeToInstant } from "./appointment-domain";

describe("appointment domain rules", () => {
  it("converts clinic wall time to an instant and back", () => {
    const instant = localDateTimeToInstant("2026-11-30T12:00");
    expect(instant.toISOString()).toBe("2026-11-30T11:00:00.000Z");
    expect(instantToLocalDateTime(instant)).toBe("2026-11-30T12:00");
  });

  it("rejects invalid dates and non-half-hour appointment starts", () => {
    expect(() => localDateTimeToInstant("2026-02-30T09:00")).toThrow();
    expect(appointmentInputSchema.safeParse({ patientId: "p1", dateTime: "2026-11-30T09:15", type: "CONSULTATION" }).success).toBe(false);
    expect(appointmentInputSchema.safeParse({ patientId: "p1", dateTime: "2026-11-30T09:30", type: "CONSULTATION" }).success).toBe(true);
  });

  it("uses the clinic weekday when checking working hours", () => {
    expect(clinicWeekday(localDateTimeToInstant("2026-11-30T09:00"))).toBe(1);
  });

  it("requires the full 30-minute slot to fit and avoids the optional break", () => {
    const schedule = { isOpen: true, opensAt: "09:00", closesAt: "17:00", breakStartsAt: "12:00", breakEndsAt: "13:00" };
    expect(appointmentFitsWorkingHours(localDateTimeToInstant("2026-11-30T09:00"), schedule)).toBe(true);
    expect(appointmentFitsWorkingHours(localDateTimeToInstant("2026-11-30T11:30"), schedule)).toBe(true);
    expect(appointmentFitsWorkingHours(localDateTimeToInstant("2026-11-30T12:00"), schedule)).toBe(false);
    expect(appointmentFitsWorkingHours(localDateTimeToInstant("2026-11-30T16:30"), schedule)).toBe(true);
    expect(appointmentFitsWorkingHours(localDateTimeToInstant("2026-11-30T17:00"), schedule)).toBe(false);
  });

  it("allows only the approved appointment status transitions and treats terminal statuses as final", () => {
    expect(canTransitionAppointment(AppointmentStatus.SCHEDULED, AppointmentStatus.WAITING)).toBe(true);
    expect(canTransitionAppointment(AppointmentStatus.WAITING, AppointmentStatus.IN_CONSULTATION)).toBe(true);
    expect(canTransitionAppointment(AppointmentStatus.IN_CONSULTATION, AppointmentStatus.LEFT)).toBe(true);
    expect(canTransitionAppointment(AppointmentStatus.LEFT, AppointmentStatus.WAITING)).toBe(false);
    expect(canTransitionAppointment(AppointmentStatus.COMPLETED, AppointmentStatus.CANCELLED)).toBe(false);
  });
});
