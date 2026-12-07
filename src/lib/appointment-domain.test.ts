import { describe, expect, it } from "vitest";
import { AppointmentStatus } from "@/generated/prisma/enums";
import { APPOINTMENT_DURATION_PRESETS, DEFAULT_APPOINTMENT_MINUTES, appointmentDurationSchema, appointmentFitsWorkingHours, appointmentInputSchema, appointmentTimesOverlap, canTransitionAppointment, clinicWeekday, formatAppointmentDuration, generateAppointmentSlots, instantToLocalDateTime, isPastAppointmentTime, isPastClinicLocalDateTime, localDateTimeToInstant, parseAppointmentDuration } from "./appointment-domain";

describe("appointment domain rules", () => {
  it("converts clinic wall time to an instant and back", () => {
    const instant = localDateTimeToInstant("2026-11-30T12:00");
    expect(instant.toISOString()).toBe("2026-11-30T11:00:00.000Z");
    expect(instantToLocalDateTime(instant)).toBe("2026-11-30T12:00");
  });

  it("rejects past and exact-current starts while allowing future clinic-local starts across timezone boundaries", () => {
    const now = new Date("2026-11-30T11:00:00.000Z"); // 12:00 in Africa/Tunis
    expect(isPastClinicLocalDateTime("2026-11-30T09:00", now)).toBe(true);
    expect(isPastClinicLocalDateTime("2026-11-30T11:30", now)).toBe(true);
    expect(isPastClinicLocalDateTime("2026-11-30T12:00", now)).toBe(true);
    expect(isPastClinicLocalDateTime("2026-11-30T14:00", now)).toBe(false);
    expect(isPastClinicLocalDateTime("2026-12-01T09:00", now)).toBe(false);
    expect(isPastClinicLocalDateTime("2026-11-29T23:59", now)).toBe(true);
    expect(isPastAppointmentTime(new Date(now.getTime() - 1), now)).toBe(true);
    expect(isPastAppointmentTime(new Date(now.getTime() + 1), now)).toBe(false);
  });

  it("defaults new appointments to 30 minutes and accepts minute-level start times", () => {
    expect(DEFAULT_APPOINTMENT_MINUTES).toBe(30);
    expect(() => localDateTimeToInstant("2026-02-30T09:00")).toThrow();
    expect(appointmentInputSchema.safeParse({ patientId: "p1", dateTime: "2026-11-30T09:15", type: "CONSULTATION" }).success).toBe(true);
    expect(appointmentInputSchema.safeParse({ patientId: "p1", dateTime: "2026-11-30T09:30", type: "CONSULTATION" }).success).toBe(true);
  });

  it("accepts preset and custom durations within clinic boundaries", () => {
    expect(APPOINTMENT_DURATION_PRESETS).toEqual([15, 20, 30, 45, 60, 90, 120]);
    for (const preset of APPOINTMENT_DURATION_PRESETS) expect(appointmentDurationSchema.safeParse(preset).success).toBe(true);
    expect(appointmentDurationSchema.safeParse(90).success).toBe(true);
    expect(appointmentDurationSchema.safeParse(5).success).toBe(true);
    expect(appointmentDurationSchema.safeParse(4).success).toBe(false);
    expect(appointmentDurationSchema.safeParse(241).success).toBe(false);
    expect(appointmentDurationSchema.safeParse(15.5).success).toBe(false);
    expect(parseAppointmentDuration("1", "30")).toBe(90);
    expect(parseAppointmentDuration("0", "15")).toBe(15);
    expect(parseAppointmentDuration("4", "59")).toBeUndefined();
    expect(parseAppointmentDuration("0", "4")).toBeUndefined();
    expect(formatAppointmentDuration(90)).toBe("1h 30m");
  });

  it("uses the clinic weekday when checking working hours", () => {
    expect(clinicWeekday(localDateTimeToInstant("2026-11-30T09:00"))).toBe(1);
  });

  it("checks the full configured appointment duration against breaks and closing time", () => {
    const schedule = { isOpen: true, opensAt: "09:00", closesAt: "17:00", breakStartsAt: "12:00", breakEndsAt: "13:00" };
    expect(appointmentFitsWorkingHours(localDateTimeToInstant("2026-11-30T09:00"), schedule)).toBe(true);
    expect(appointmentFitsWorkingHours(localDateTimeToInstant("2026-11-30T11:30"), schedule)).toBe(true);
    expect(appointmentFitsWorkingHours(localDateTimeToInstant("2026-11-30T12:00"), schedule)).toBe(false);
    expect(appointmentFitsWorkingHours(localDateTimeToInstant("2026-11-30T16:30"), schedule)).toBe(true);
    expect(appointmentFitsWorkingHours(localDateTimeToInstant("2026-11-30T17:00"), schedule)).toBe(false);
    expect(appointmentFitsWorkingHours(localDateTimeToInstant("2026-11-30T11:30"), schedule, 45)).toBe(false);
    expect(appointmentFitsWorkingHours(localDateTimeToInstant("2026-11-30T15:30"), schedule, 90)).toBe(true);
    expect(appointmentFitsWorkingHours(localDateTimeToInstant("2026-11-30T15:45"), schedule, 90)).toBe(false);
    expect(appointmentFitsWorkingHours(localDateTimeToInstant("2026-11-30T12:30"), schedule, 15)).toBe(false);
    expect(appointmentFitsWorkingHours(localDateTimeToInstant("2026-11-30T09:00"), { ...schedule, isOpen: false }, 15)).toBe(false);
  });

  it("detects overlap using each appointment's stored duration and clinic timezone", () => {
    const start = localDateTimeToInstant("2026-11-30T09:00");
    expect(appointmentTimesOverlap(start, 90, localDateTimeToInstant("2026-11-30T10:15"), 30)).toBe(true);
    expect(appointmentTimesOverlap(start, 90, localDateTimeToInstant("2026-11-30T10:30"), 30)).toBe(false);
    expect(appointmentTimesOverlap(start, 20, localDateTimeToInstant("2026-11-30T09:20"), 15)).toBe(false);
    expect(clinicWeekday(localDateTimeToInstant("2026-11-30T00:15"))).toBe(1);
    expect(instantToLocalDateTime(localDateTimeToInstant("2026-11-30T09:00"))).toBe("2026-11-30T09:00");
  });

  it("generates configurable slots, blocks full appointment durations, and marks pending and booked time", () => {
    const dateKey = "2026-11-30";
    const slots = generateAppointmentSlots({
      dateKey,
      durationMinutes: 60,
      schedule: { isOpen: true, opensAt: "09:00", closesAt: "12:00", breakStartsAt: null, breakEndsAt: null },
      appointments: [
        { date: localDateTimeToInstant(`${dateKey}T09:00`), durationMinutes: 60, status: AppointmentStatus.SCHEDULED },
        { date: localDateTimeToInstant(`${dateKey}T10:00`), durationMinutes: 60, status: AppointmentStatus.CONFIRMED },
      ],
    });
    expect(slots.map(({ dateTime, status }) => [dateTime, status])).toEqual([
      [`${dateKey}T09:00`, "pending"],
      [`${dateKey}T10:00`, "booked"],
      [`${dateKey}T11:00`, "available"],
    ]);
  });

  it("marks appointments that cross breaks or blocked periods unavailable", () => {
    const dateKey = "2026-11-30";
    const slots = generateAppointmentSlots({
      dateKey,
      durationMinutes: 30,
      schedule: { isOpen: true, opensAt: "11:00", closesAt: "14:00", breakStartsAt: "12:00", breakEndsAt: "13:00" },
      blockedPeriods: [{ startsAt: localDateTimeToInstant(`${dateKey}T13:00`), endsAt: localDateTimeToInstant(`${dateKey}T13:30`) }],
    });
    expect(slots.map(({ status }) => status)).toEqual(["available", "available", "unavailable", "unavailable", "unavailable", "available"]);
  });

  it("returns no slots for holidays and closed days", () => {
    expect(generateAppointmentSlots({ dateKey: "2026-11-30", schedule: { isOpen: false, opensAt: null, closesAt: null, breakStartsAt: null, breakEndsAt: null } })).toEqual([]);
  });

  it("allows only the approved appointment status transitions and treats terminal statuses as final", () => {
    expect(canTransitionAppointment(AppointmentStatus.SCHEDULED, AppointmentStatus.WAITING)).toBe(true);
    expect(canTransitionAppointment(AppointmentStatus.WAITING, AppointmentStatus.IN_CONSULTATION)).toBe(true);
    expect(canTransitionAppointment(AppointmentStatus.IN_CONSULTATION, AppointmentStatus.LEFT)).toBe(true);
    expect(canTransitionAppointment(AppointmentStatus.LEFT, AppointmentStatus.WAITING)).toBe(false);
    expect(canTransitionAppointment(AppointmentStatus.COMPLETED, AppointmentStatus.CANCELLED)).toBe(false);
  });
});
