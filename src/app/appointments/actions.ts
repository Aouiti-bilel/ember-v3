"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { AppointmentSource, AppointmentStatus, AppointmentType } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";
import { DEFAULT_APPOINTMENT_MINUTES, appointmentFitsWorkingHours, appointmentInputSchema, appointmentTimesOverlap, canTransitionAppointment, clinicDayInputSchema, clinicWeekday, instantToLocalDateTime, isPastAppointmentTime, localDateTimeToInstant, parseAppointmentDuration } from "@/lib/appointment-domain";
import { getAppointmentSlots } from "@/lib/appointment-availability";
import { prisma } from "@/lib/prisma";
import { requireAuthenticatedSession } from "@/lib/auth-server";

export type AppointmentActionState = {
  error?: string;
  fieldErrors?: Record<string, string[]>;
  values?: { patientId: string; dateTime: string; type: string; notes: string };
};
export type ClinicDayActionState = {
  error?: string;
  saved?: boolean;
  values?: { isOpen: boolean; opensAt: string; closesAt: string; breakStartsAt: string; breakEndsAt: string };
};
export type AppointmentDurationActionState = { error?: string; saved?: boolean; durationMinutes?: number };
export type ClinicAvailabilityActionState = { error?: string; saved?: boolean };

function valuesFrom(formData: FormData): NonNullable<AppointmentActionState["values"]> {
  return {
    patientId: String(formData.get("patientId") ?? ""),
    dateTime: String(formData.get("dateTime") ?? ""),
    type: String(formData.get("type") ?? AppointmentType.CONSULTATION),
    notes: String(formData.get("notes") ?? ""),
  };
}

async function validateAvailability(transaction: Prisma.TransactionClient, date: Date, durationMinutes: number, excludeId?: string) {
  if (isPastAppointmentTime(date)) return "Past appointment times are not allowed.";
  const localDateTime = instantToLocalDateTime(date);
  const { slots } = await getAppointmentSlots(localDateTime.slice(0, 10), transaction, excludeId, durationMinutes);
  const slot = slots.find(({ dateTime }) => dateTime === localDateTime);
  if (slot?.status === "available") return isPastAppointmentTime(date) ? "Past appointment times are not allowed." : undefined;
  if (slot?.status === "pending" || slot?.status === "booked") return "That appointment overlaps another active appointment. Refresh and choose another time.";
  return "That appointment does not fit within clinic hours, a break, or a blocked period.";
}

async function lockClinicWeekday(transaction: Prisma.TransactionClient, weekday: number) {
  // pg_advisory_xact_lock returns PostgreSQL's `void` type, which Prisma 7's
  // driver adapter cannot deserialize as a $queryRaw result. Cast it to text.
  await transaction.$queryRaw`SELECT pg_advisory_xact_lock(72631000, ${weekday})::text`;
}

function revalidateAppointmentViews() {
  revalidatePath("/");
  revalidatePath("/calendar");
  revalidatePath("/appointments");
  revalidatePath("/waiting-room");
}

export async function createAppointmentAction(_previous: AppointmentActionState, formData: FormData): Promise<AppointmentActionState> {
  await requireAuthenticatedSession();
  const values = valuesFrom(formData);
  const parsed = appointmentInputSchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]>, values };
  const patient = await prisma.patient.findUnique({ where: { id: parsed.data.patientId }, select: { archivedAt: true } });
  if (!patient) return { error: "Choose an existing patient.", values };
  if (patient.archivedAt) return { error: "Archived patients cannot receive new appointments.", values };
  let date: Date;
  try { date = localDateTimeToInstant(parsed.data.dateTime); }
  catch (error) { return { error: error instanceof Error ? error.message : "Choose a valid appointment time.", values }; }
  let appointmentId: string;
  try {
    const created = await prisma.$transaction(async (transaction) => {
      await lockClinicWeekday(transaction, clinicWeekday(date));
      await transaction.$queryRaw`SELECT "id" FROM "ClinicSettings" WHERE "id" = 'clinic' FOR SHARE`;
      const settings = await transaction.clinicSettings.findUnique({ where: { id: "clinic" } });
      const durationMinutes = settings?.appointmentDurationMinutes ?? DEFAULT_APPOINTMENT_MINUTES;
      const availabilityError = await validateAvailability(transaction, date, durationMinutes);
      if (availabilityError) throw new Error(availabilityError);
      return transaction.appointment.create({ data: {
        patientId: parsed.data.patientId,
        date,
        durationMinutes,
        type: parsed.data.type,
        source: AppointmentSource.SCHEDULED,
        status: AppointmentStatus.SCHEDULED,
        notes: parsed.data.notes || null,
      }, select: { id: true } });
    });
    appointmentId = created.id;
  } catch (error) {
    if (error instanceof Error && (error.message.includes("does not fit within") || error.message.includes("overlaps another") || error.message === "Past appointment times are not allowed.")) return { error: error.message, values };
    return { error: "That slot is no longer available. Refresh and choose another time.", values };
  }
  revalidateAppointmentViews();
  redirect(`/appointments/${appointmentId}`);
}

export async function updateAppointmentAction(appointmentId: string, _previous: AppointmentActionState, formData: FormData): Promise<AppointmentActionState> {
  await requireAuthenticatedSession();
  const values = valuesFrom(formData);
  const parsed = appointmentInputSchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]>, values };
  const current = await prisma.appointment.findUnique({ where: { id: appointmentId }, select: { source: true, type: true, status: true } });
  if (!current) return { error: "Appointment not found.", values };
  if (current.source !== AppointmentSource.SCHEDULED || current.type === AppointmentType.EMERGENCY || (current.status !== AppointmentStatus.SCHEDULED && current.status !== AppointmentStatus.CONFIRMED)) {
    return { error: "Only scheduled appointments that have not arrived can be edited.", values };
  }
  const patient = await prisma.patient.findUnique({ where: { id: parsed.data.patientId }, select: { archivedAt: true } });
  if (!patient || patient.archivedAt) return { error: "Choose an active patient.", values };
  let date: Date;
  try { date = localDateTimeToInstant(parsed.data.dateTime); }
  catch (error) { return { error: error instanceof Error ? error.message : "Choose a valid appointment time.", values };
  }
  try {
    await prisma.$transaction(async (transaction) => {
      const current = await transaction.appointment.findUnique({ where: { id: appointmentId }, select: { durationMinutes: true, source: true, type: true, status: true } });
      if (!current || current.source !== AppointmentSource.SCHEDULED || current.type === AppointmentType.EMERGENCY || (current.status !== AppointmentStatus.SCHEDULED && current.status !== AppointmentStatus.CONFIRMED)) throw new Error("Appointment can no longer be edited.");
      await lockClinicWeekday(transaction, clinicWeekday(date));
      const availabilityError = await validateAvailability(transaction, date, current.durationMinutes, appointmentId);
      if (availabilityError) throw new Error(availabilityError);
      await transaction.appointment.update({ where: { id: appointmentId }, data: { patientId: parsed.data.patientId, date, type: parsed.data.type, notes: parsed.data.notes || null } });
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Past appointment times are not allowed.") return { error: error.message, values };
    return { error: "That slot is no longer available. Refresh and choose another time.", values };
  }
  revalidateAppointmentViews();
  revalidatePath(`/appointments/${appointmentId}`);
  redirect(`/appointments/${appointmentId}`);
}

export async function changeAppointmentStatusAction(appointmentId: string, formData: FormData) {
  await requireAuthenticatedSession();
  const requestedStatus = String(formData.get("status")) as AppointmentStatus;
  const current = await prisma.appointment.findUniqueOrThrow({ where: { id: appointmentId }, select: { status: true, source: true, type: true, arrivedAt: true, date: true, durationMinutes: true } });
  if (!Object.values(AppointmentStatus).includes(requestedStatus) || !canTransitionAppointment(current.status, requestedStatus)) redirect(`/appointments/${appointmentId}?transition=invalid`);
  try {
    await prisma.$transaction(async (transaction) => {
      const fresh = await transaction.appointment.findUniqueOrThrow({ where: { id: appointmentId }, select: { status: true, source: true, type: true, arrivedAt: true, date: true, durationMinutes: true } });
      if (fresh.status !== current.status || !canTransitionAppointment(fresh.status, requestedStatus)) throw new Error("Appointment status changed.");
      if (requestedStatus === AppointmentStatus.CONFIRMED && fresh.source === AppointmentSource.SCHEDULED && fresh.type !== AppointmentType.EMERGENCY) {
        await lockClinicWeekday(transaction, clinicWeekday(fresh.date));
        const error = await validateAvailability(transaction, fresh.date, fresh.durationMinutes, appointmentId);
        if (error) throw new Error(error);
      }
      await transaction.appointment.update({ where: { id: appointmentId }, data: {
        status: requestedStatus,
        ...(requestedStatus === AppointmentStatus.WAITING && !fresh.arrivedAt ? { arrivedAt: new Date() } : {}),
        ...(requestedStatus !== AppointmentStatus.WAITING ? { queuePriority: false } : {}),
      } });
    });
  } catch {
    redirect(`/appointments/${appointmentId}?transition=unavailable`);
  }
  revalidateAppointmentViews();
  revalidatePath(`/appointments/${appointmentId}`);
  redirect(`/appointments/${appointmentId}`);
}

export async function saveClinicDayAction(weekday: number, _previous: ClinicDayActionState, formData: FormData): Promise<ClinicDayActionState> {
  await requireAuthenticatedSession();
  if (!Number.isInteger(weekday) || weekday < 1 || weekday > 7) return { error: "Choose a valid weekday." };
  const isOpen = formData.get("isOpen") === "on";
  const values = {
    isOpen,
    opensAt: String(formData.get("opensAt") ?? ""),
    closesAt: String(formData.get("closesAt") ?? ""),
    breakStartsAt: String(formData.get("breakStartsAt") ?? ""),
    breakEndsAt: String(formData.get("breakEndsAt") ?? ""),
  };
  const parsed = clinicDayInputSchema.safeParse({
    isOpen,
    opensAt: values.opensAt || undefined,
    closesAt: values.closesAt || undefined,
    breakStartsAt: values.breakStartsAt || undefined,
    breakEndsAt: values.breakEndsAt || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check these clinic hours.", values };
  const dayValues = {
    isOpen,
    opensAt: isOpen ? parsed.data.opensAt ?? null : null,
    closesAt: isOpen ? parsed.data.closesAt ?? null : null,
    breakStartsAt: isOpen ? parsed.data.breakStartsAt ?? null : null,
    breakEndsAt: isOpen ? parsed.data.breakEndsAt ?? null : null,
  };
  let invalidatesBooking: boolean;
  try {
    invalidatesBooking = await prisma.$transaction(async (transaction) => {
      await lockClinicWeekday(transaction, weekday);
      const activeAppointments = await transaction.appointment.findMany({
        where: { source: AppointmentSource.SCHEDULED, type: { not: AppointmentType.EMERGENCY }, status: { in: [AppointmentStatus.SCHEDULED, AppointmentStatus.CONFIRMED, AppointmentStatus.WAITING, AppointmentStatus.IN_CONSULTATION] } },
        select: { date: true, durationMinutes: true },
      });
      const activeDates = [...new Set(activeAppointments.filter(({ date }) => clinicWeekday(date) === weekday).map(({ date }) => instantToLocalDateTime(date).slice(0, 10)))];
      const dateOverrides = await transaction.clinicDateOverride.findMany({ where: { date: { in: activeDates.map((key) => new Date(`${key}T00:00:00.000Z`)) } } });
      const overrideByDate = new Map(dateOverrides.map((override) => [override.date.toISOString().slice(0, 10), override]));
      const invalid = activeAppointments.some(({ date, durationMinutes }) => {
        if (clinicWeekday(date) !== weekday) return false;
        const effectiveDay = overrideByDate.get(instantToLocalDateTime(date).slice(0, 10)) ?? dayValues;
        return !appointmentFitsWorkingHours(date, effectiveDay, durationMinutes);
      });
      if (!invalid) await transaction.clinicDaySchedule.upsert({ where: { weekday }, create: { weekday, ...dayValues }, update: dayValues });
      return invalid;
    });
  } catch {
    return { error: "Could not save working hours. No changes were saved. Please try again later or contact support.", values };
  }
  if (invalidatesBooking) return { error: "These hours would make an existing active appointment unavailable. Keep the current hours or resolve the booking first.", values };
  revalidatePath("/clinic-hours");
  revalidatePath("/calendar");
  return { saved: true, values };
}

export async function saveAppointmentDurationAction(_previous: AppointmentDurationActionState, formData: FormData): Promise<AppointmentDurationActionState> {
  await requireAuthenticatedSession();
  const durationMinutes = parseAppointmentDuration(
    typeof formData.get("hours") === "string" ? String(formData.get("hours")) : null,
    typeof formData.get("minutes") === "string" ? String(formData.get("minutes")) : null,
  );
  if (durationMinutes === undefined) return { error: "Choose a duration between 5 minutes and 4 hours." };
  await prisma.clinicSettings.upsert({
    where: { id: "clinic" },
    create: { id: "clinic", appointmentDurationMinutes: durationMinutes },
    update: { appointmentDurationMinutes: durationMinutes },
  });
  revalidatePath("/clinic-hours");
  revalidatePath("/appointments/new");
  return { saved: true, durationMinutes };
}

export async function saveClinicDateOverrideAction(_previous: ClinicAvailabilityActionState, formData: FormData): Promise<ClinicAvailabilityActionState> {
  await requireAuthenticatedSession();
  const dateKey = String(formData.get("date") ?? "");
  let date: Date;
  try { date = localDateTimeToInstant(`${dateKey}T00:00`); }
  catch { return { error: "Choose a valid exception date." }; }
  const isOpen = formData.get("isOpen") === "on";
  const parsed = clinicDayInputSchema.safeParse({
    isOpen,
    opensAt: String(formData.get("opensAt") ?? "") || undefined,
    closesAt: String(formData.get("closesAt") ?? "") || undefined,
    breakStartsAt: String(formData.get("breakStartsAt") ?? "") || undefined,
    breakEndsAt: String(formData.get("breakEndsAt") ?? "") || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the exception hours." };
  const dateKeyDb = new Date(`${dateKey}T00:00:00.000Z`);
  const weekday = clinicWeekday(date);
  const day = {
    isOpen,
    opensAt: isOpen ? parsed.data.opensAt ?? null : null,
    closesAt: isOpen ? parsed.data.closesAt ?? null : null,
    breakStartsAt: isOpen ? parsed.data.breakStartsAt ?? null : null,
    breakEndsAt: isOpen ? parsed.data.breakEndsAt ?? null : null,
  };
  const label = String(formData.get("label") ?? "").trim().slice(0, 120) || null;
  const invalidatesBooking = await prisma.$transaction(async (transaction) => {
    await lockClinicWeekday(transaction, weekday);
    const start = localDateTimeToInstant(`${dateKey}T00:00`);
    const end = localDateTimeToInstant(`${dateKey}T23:59`);
    const appointments = await transaction.appointment.findMany({
      where: { source: AppointmentSource.SCHEDULED, type: { not: AppointmentType.EMERGENCY }, status: { in: [AppointmentStatus.SCHEDULED, AppointmentStatus.CONFIRMED, AppointmentStatus.WAITING, AppointmentStatus.IN_CONSULTATION] }, date: { gte: start, lte: end } },
      select: { date: true, durationMinutes: true },
    });
    const invalid = appointments.some(({ date: appointmentDate, durationMinutes }) => !appointmentFitsWorkingHours(appointmentDate, day, durationMinutes));
    if (!invalid) await transaction.clinicDateOverride.upsert({ where: { date: dateKeyDb }, create: { date: dateKeyDb, ...day, label }, update: { ...day, label } });
    return invalid;
  });
  if (invalidatesBooking) return { error: "This exception would make an existing appointment unavailable. Resolve that booking first." };
  revalidatePath("/clinic-hours"); revalidatePath("/appointments/new"); revalidatePath("/calendar");
  return { saved: true };
}

export async function addClinicBlockedPeriodAction(_previous: ClinicAvailabilityActionState, formData: FormData): Promise<ClinicAvailabilityActionState> {
  await requireAuthenticatedSession();
  const startsText = String(formData.get("startsAt") ?? "");
  const endsText = String(formData.get("endsAt") ?? "");
  let startsAt: Date; let endsAt: Date;
  try { startsAt = localDateTimeToInstant(startsText); endsAt = localDateTimeToInstant(endsText); }
  catch { return { error: "Choose valid block start and end times." }; }
  if (startsAt >= endsAt) return { error: "The blocked period must end after it starts." };
  const label = String(formData.get("label") ?? "").trim().slice(0, 120) || null;
  const conflict = await prisma.$transaction(async (transaction) => {
    for (let weekday = 1; weekday <= 7; weekday++) await lockClinicWeekday(transaction, weekday);
    const appointments = await transaction.appointment.findMany({
      where: { source: AppointmentSource.SCHEDULED, type: { not: AppointmentType.EMERGENCY }, status: { in: [AppointmentStatus.SCHEDULED, AppointmentStatus.CONFIRMED, AppointmentStatus.WAITING, AppointmentStatus.IN_CONSULTATION] }, date: { gt: new Date(startsAt.getTime() - 240 * 60_000), lt: endsAt } },
      select: { date: true, durationMinutes: true },
    });
    const overlaps = appointments.some(({ date, durationMinutes }) => appointmentTimesOverlap(startsAt, Math.ceil((endsAt.getTime() - startsAt.getTime()) / 60_000), date, durationMinutes));
    if (!overlaps) await transaction.clinicBlockedPeriod.create({ data: { startsAt, endsAt, label } });
    return overlaps;
  });
  if (conflict) return { error: "This blocked period overlaps an existing appointment. Existing bookings were kept." };
  revalidatePath("/clinic-hours"); revalidatePath("/appointments/new"); revalidatePath("/calendar");
  return { saved: true };
}

export async function removeClinicBlockedPeriodAction(_previous: ClinicAvailabilityActionState, formData: FormData): Promise<ClinicAvailabilityActionState> {
  await requireAuthenticatedSession();
  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "Choose a blocked period." };
  await prisma.clinicBlockedPeriod.deleteMany({ where: { id } });
  revalidatePath("/clinic-hours"); revalidatePath("/appointments/new"); revalidatePath("/calendar");
  return { saved: true };
}

export async function removeClinicDateOverrideAction(_previous: ClinicAvailabilityActionState, formData: FormData): Promise<ClinicAvailabilityActionState> {
  await requireAuthenticatedSession();
  const dateKey = String(formData.get("date") ?? "");
  let date: Date;
  try { date = localDateTimeToInstant(`${dateKey}T00:00`); } catch { return { error: "Choose a valid exception date." }; }
  const weekday = clinicWeekday(date);
  const dbDate = new Date(`${dateKey}T00:00:00.000Z`);
  const result = await prisma.$transaction(async (transaction) => {
    await lockClinicWeekday(transaction, weekday);
    const weeklyDay = await transaction.clinicDaySchedule.findUnique({ where: { weekday } });
    const appointments = await transaction.appointment.findMany({ where: { source: AppointmentSource.SCHEDULED, type: { not: AppointmentType.EMERGENCY }, status: { in: [AppointmentStatus.SCHEDULED, AppointmentStatus.CONFIRMED, AppointmentStatus.WAITING, AppointmentStatus.IN_CONSULTATION] }, date: { gte: localDateTimeToInstant(`${dateKey}T00:00`), lt: localDateTimeToInstant(`${dateKey}T23:59`) } }, select: { date: true, durationMinutes: true } });
    if (appointments.some((appointment) => !weeklyDay || !appointmentFitsWorkingHours(appointment.date, weeklyDay, appointment.durationMinutes))) return false;
    await transaction.clinicDateOverride.deleteMany({ where: { date: dbDate } });
    return true;
  });
  if (!result) return { error: "The regular weekly hours would make an existing appointment unavailable. Keep the date exception." };
  revalidatePath("/clinic-hours"); revalidatePath("/appointments/new"); revalidatePath("/calendar");
  return { saved: true };
}
