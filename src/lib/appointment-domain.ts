import { z } from "zod";
import { AppointmentStatus, AppointmentType } from "@/generated/prisma/enums";

export const CLINIC_TIME_ZONE = "Africa/Tunis";
export const DEFAULT_APPOINTMENT_MINUTES = 30;
export const MIN_APPOINTMENT_MINUTES = 5;
export const MAX_APPOINTMENT_MINUTES = 240;
export const APPOINTMENT_DURATION_PRESETS = [15, 20, 30, 45, 60, 90, 120] as const;

export const appointmentDurationSchema = z.number().int().min(MIN_APPOINTMENT_MINUTES).max(MAX_APPOINTMENT_MINUTES);

export function parseAppointmentDuration(hoursValue: string | null, minutesValue: string | null) {
  const hours = hoursValue !== null && /^\d+$/.test(hoursValue) ? Number(hoursValue) : NaN;
  const minutes = minutesValue !== null && /^\d+$/.test(minutesValue) ? Number(minutesValue) : NaN;
  const durationMinutes = hours * 60 + minutes;
  return Number.isInteger(hours) && hours >= 0 && hours <= 4
    && Number.isInteger(minutes) && minutes >= 0 && minutes <= 59
    && appointmentDurationSchema.safeParse(durationMinutes).success
    ? durationMinutes
    : undefined;
}

export const appointmentInputSchema = z.object({
  patientId: z.string().min(1, "Choose a patient."),
  dateTime: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:[0-5]\d$/, "Choose a valid appointment start time."),
  type: z.enum([AppointmentType.CONSULTATION, AppointmentType.FOLLOW_UP, AppointmentType.CHECK_UP], { error: "Choose a valid appointment type." }),
  notes: z.string().trim().max(2000, "Notes must be 2,000 characters or fewer.").optional(),
});

export const clinicDayInputSchema = z.object({
  isOpen: z.boolean(),
  opensAt: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a valid time using the 24-hour HH:MM format.").optional(),
  closesAt: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a valid time using the 24-hour HH:MM format.").optional(),
  breakStartsAt: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a valid time using the 24-hour HH:MM format.").optional(),
  breakEndsAt: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a valid time using the 24-hour HH:MM format.").optional(),
}).superRefine((day, context) => {
  if (!day.isOpen) return;
  if (!day.opensAt || !day.closesAt || day.opensAt >= day.closesAt) {
    context.addIssue({ code: "custom", message: "Set opening and closing times in the correct order.", path: ["opensAt"] });
  }
  const hasBreakStart = Boolean(day.breakStartsAt);
  const hasBreakEnd = Boolean(day.breakEndsAt);
  if (hasBreakStart !== hasBreakEnd) context.addIssue({ code: "custom", message: "Enter both break times or leave both blank.", path: ["breakStartsAt"] });
  if (hasBreakStart && hasBreakEnd && day.opensAt && day.closesAt && !(day.opensAt <= day.breakStartsAt! && day.breakStartsAt! < day.breakEndsAt! && day.breakEndsAt! <= day.closesAt)) {
    context.addIssue({ code: "custom", message: "The break must fit within clinic hours.", path: ["breakStartsAt"] });
  }
});

const partsFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: CLINIC_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

function zonedParts(date: Date) {
  const parts = Object.fromEntries(partsFormatter.formatToParts(date).map(({ type, value }) => [type, value]));
  return { year: Number(parts.year), month: Number(parts.month), day: Number(parts.day), hour: Number(parts.hour), minute: Number(parts.minute) };
}

export function localDateTimeToInstant(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) throw new Error("Choose a valid appointment date and time.");
  const [, yearText, monthText, dayText, hourText, minuteText] = match;
  const requested = { year: Number(yearText), month: Number(monthText), day: Number(dayText), hour: Number(hourText), minute: Number(minuteText) };
  const naiveUtc = Date.UTC(requested.year, requested.month - 1, requested.day, requested.hour, requested.minute);
  const normalized = new Date(naiveUtc);
  if (normalized.getUTCFullYear() !== requested.year || normalized.getUTCMonth() + 1 !== requested.month || normalized.getUTCDate() !== requested.day || requested.hour > 23 || requested.minute > 59) {
    throw new Error("Choose a valid appointment date and time.");
  }
  const displayed = zonedParts(new Date(naiveUtc));
  const offsetMs = Date.UTC(displayed.year, displayed.month - 1, displayed.day, displayed.hour, displayed.minute) - naiveUtc;
  const instant = new Date(naiveUtc - offsetMs);
  const actual = zonedParts(instant);
  if (actual.year !== requested.year || actual.month !== requested.month || actual.day !== requested.day || actual.hour !== requested.hour || actual.minute !== requested.minute) {
    throw new Error("This local time does not exist in the clinic time zone.");
  }
  return instant;
}

export function instantToLocalDateTime(date: Date) {
  const parts = zonedParts(date);
  return `${String(parts.year).padStart(4, "0")}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}T${String(parts.hour).padStart(2, "0")}:${String(parts.minute).padStart(2, "0")}`;
}

/** Appointment starts at the current instant are rejected along with earlier times. */
export function isPastAppointmentTime(date: Date, now = new Date()) {
  return date.getTime() <= now.getTime();
}

export function isPastClinicLocalDateTime(value: string, now = new Date()) {
  return isPastAppointmentTime(localDateTimeToInstant(value), now);
}

export function clinicWeekday(date: Date) {
  const { year, month, day } = zonedParts(date);
  const dayOfWeek = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return dayOfWeek === 0 ? 7 : dayOfWeek;
}

export function clinicTime(date: Date) {
  const { hour, minute } = zonedParts(date);
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function appointmentFitsWorkingHours(date: Date, day: { isOpen: boolean; opensAt: string | null; closesAt: string | null; breakStartsAt: string | null; breakEndsAt: string | null }, durationMinutes = DEFAULT_APPOINTMENT_MINUTES) {
  if (!appointmentDurationSchema.safeParse(durationMinutes).success) return false;
  if (!day.isOpen || !day.opensAt || !day.closesAt) return false;
  const start = clinicTime(date);
  const endDate = new Date(date.getTime() + durationMinutes * 60_000);
  const end = clinicTime(endDate);
  const crossesDate = instantToLocalDateTime(endDate).slice(0, 10) !== instantToLocalDateTime(date).slice(0, 10);
  if (start < day.opensAt || end > day.closesAt || crossesDate) return false;
  if (day.breakStartsAt && day.breakEndsAt && start < day.breakEndsAt && end > day.breakStartsAt) return false;
  return true;
}

export function appointmentTimesOverlap(start: Date, durationMinutes: number, otherStart: Date, otherDurationMinutes: number) {
  const end = start.getTime() + durationMinutes * 60_000;
  const otherEnd = otherStart.getTime() + otherDurationMinutes * 60_000;
  return start.getTime() < otherEnd && otherStart.getTime() < end;
}

export type SlotStatus = "available" | "booked" | "pending" | "unavailable";
export type AppointmentSlot = { dateTime: string; endsAt: string; status: SlotStatus };
type SlotSchedule = { isOpen: boolean; opensAt: string | null; closesAt: string | null; breakStartsAt: string | null; breakEndsAt: string | null };
type SlotAppointment = { date: Date; durationMinutes: number; status: AppointmentStatus };
type SlotBlock = { startsAt: Date; endsAt: Date };

export function generateAppointmentSlots({ dateKey, schedule, durationMinutes = DEFAULT_APPOINTMENT_MINUTES, appointments = [], blockedPeriods = [] }: {
  dateKey: string;
  schedule: SlotSchedule | null;
  durationMinutes?: number;
  appointments?: SlotAppointment[];
  blockedPeriods?: SlotBlock[];
}): AppointmentSlot[] {
  if (!schedule?.isOpen || !schedule.opensAt || !schedule.closesAt || !Number.isInteger(durationMinutes) || durationMinutes < MIN_APPOINTMENT_MINUTES || durationMinutes > MAX_APPOINTMENT_MINUTES) return [];
  const start = localDateTimeToInstant(`${dateKey}T${schedule.opensAt}`);
  const close = localDateTimeToInstant(`${dateKey}T${schedule.closesAt}`);
  const slots: AppointmentSlot[] = [];
  for (let cursor = start; cursor.getTime() + durationMinutes * 60_000 <= close.getTime(); cursor = new Date(cursor.getTime() + durationMinutes * 60_000)) {
    const dateTime = instantToLocalDateTime(cursor);
    const end = new Date(cursor.getTime() + durationMinutes * 60_000);
    const matching = appointments.filter((appointment) => appointmentTimesOverlap(cursor, durationMinutes, appointment.date, appointment.durationMinutes));
    const blocked = blockedPeriods.some((period) => cursor < period.endsAt && period.startsAt < end);
    const fitsSchedule = appointmentFitsWorkingHours(cursor, schedule, durationMinutes);
    const status: SlotStatus = matching.length
      ? matching.some(({ status: appointmentStatus }) => appointmentStatus !== AppointmentStatus.SCHEDULED) ? "booked" : "pending"
      : blocked || !fitsSchedule ? "unavailable" : "available";
    slots.push({ dateTime, endsAt: instantToLocalDateTime(end), status });
  }
  return slots;
}

export function formatAppointmentDuration(durationMinutes: number) {
  const hours = Math.floor(durationMinutes / 60);
  const minutes = durationMinutes % 60;
  if (hours && minutes) return `${hours}h ${minutes}m`;
  if (hours) return `${hours}h`;
  return `${minutes} min`;
}

export const APPOINTMENT_TRANSITIONS: Record<AppointmentStatus, readonly AppointmentStatus[]> = {
  SCHEDULED: [AppointmentStatus.CONFIRMED, AppointmentStatus.WAITING, AppointmentStatus.CANCELLED, AppointmentStatus.NO_SHOW],
  CONFIRMED: [AppointmentStatus.WAITING, AppointmentStatus.CANCELLED, AppointmentStatus.NO_SHOW],
  WAITING: [AppointmentStatus.IN_CONSULTATION, AppointmentStatus.CANCELLED, AppointmentStatus.LEFT],
  IN_CONSULTATION: [AppointmentStatus.COMPLETED, AppointmentStatus.LEFT],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
  LEFT: [],
};

export function canTransitionAppointment(from: AppointmentStatus, to: AppointmentStatus) {
  return APPOINTMENT_TRANSITIONS[from].includes(to);
}
