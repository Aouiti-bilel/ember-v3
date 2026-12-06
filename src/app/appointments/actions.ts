"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { AppointmentSource, AppointmentStatus, AppointmentType } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";
import { DEFAULT_APPOINTMENT_MINUTES, MAX_APPOINTMENT_MINUTES, appointmentFitsWorkingHours, appointmentInputSchema, appointmentTimesOverlap, canTransitionAppointment, clinicDayInputSchema, clinicWeekday, localDateTimeToInstant, parseAppointmentDuration } from "@/lib/appointment-domain";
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

function valuesFrom(formData: FormData): NonNullable<AppointmentActionState["values"]> {
  return {
    patientId: String(formData.get("patientId") ?? ""),
    dateTime: String(formData.get("dateTime") ?? ""),
    type: String(formData.get("type") ?? AppointmentType.CONSULTATION),
    notes: String(formData.get("notes") ?? ""),
  };
}

async function validateAvailability(transaction: Prisma.TransactionClient, date: Date, durationMinutes: number, excludeId?: string) {
  const weekday = clinicWeekday(date);
  await transaction.$queryRaw`SELECT pg_advisory_xact_lock(72631000, ${weekday})`;
  const day = await transaction.clinicDaySchedule.findUnique({ where: { weekday } });
  if (!day || !appointmentFitsWorkingHours(date, day, durationMinutes)) return "That appointment does not fit within clinic hours or overlaps the break.";
  const end = new Date(date.getTime() + durationMinutes * 60_000);
  const earliestStart = new Date(date.getTime() - MAX_APPOINTMENT_MINUTES * 60_000);
  const candidates = await transaction.appointment.findMany({
    where: {
      id: excludeId ? { not: excludeId } : undefined,
      source: AppointmentSource.SCHEDULED,
      type: { not: AppointmentType.EMERGENCY },
      status: { in: [AppointmentStatus.SCHEDULED, AppointmentStatus.CONFIRMED, AppointmentStatus.WAITING, AppointmentStatus.IN_CONSULTATION] },
      date: { gt: earliestStart, lt: end },
    },
    select: { id: true, date: true, durationMinutes: true },
  });
  return candidates.some((appointment) => appointmentTimesOverlap(date, durationMinutes, appointment.date, appointment.durationMinutes))
    ? "That appointment overlaps another active appointment. Refresh and choose another time."
    : undefined;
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
      await transaction.$queryRaw`SELECT pg_advisory_xact_lock(72631000, ${clinicWeekday(date)})`;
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
    if (error instanceof Error && (error.message.includes("does not fit within") || error.message.includes("overlaps another"))) return { error: error.message, values };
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
      const availabilityError = await validateAvailability(transaction, date, current.durationMinutes, appointmentId);
      if (availabilityError) throw new Error(availabilityError);
      await transaction.appointment.update({ where: { id: appointmentId }, data: { patientId: parsed.data.patientId, date, type: parsed.data.type, notes: parsed.data.notes || null } });
    });
  } catch {
    return { error: "That slot is no longer available. Refresh and choose another time.", values };
  }
  revalidateAppointmentViews();
  revalidatePath(`/appointments/${appointmentId}`);
  redirect(`/appointments/${appointmentId}`);
}

export async function changeAppointmentStatusAction(appointmentId: string, formData: FormData) {
  await requireAuthenticatedSession();
  const requestedStatus = String(formData.get("status")) as AppointmentStatus;
  const current = await prisma.appointment.findUniqueOrThrow({ where: { id: appointmentId }, select: { status: true, source: true, type: true, arrivedAt: true } });
  if (!Object.values(AppointmentStatus).includes(requestedStatus) || !canTransitionAppointment(current.status, requestedStatus)) redirect(`/appointments/${appointmentId}?transition=invalid`);
  const update = {
    status: requestedStatus,
    ...(requestedStatus === AppointmentStatus.WAITING && !current.arrivedAt ? { arrivedAt: new Date() } : {}),
    ...(requestedStatus !== AppointmentStatus.WAITING ? { queuePriority: false } : {}),
  };
  await prisma.appointment.update({ where: { id: appointmentId }, data: update });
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
  const invalidatesBooking = await prisma.$transaction(async (transaction) => {
    await transaction.$queryRaw`SELECT pg_advisory_xact_lock(72631000, ${weekday})`;
    const activeAppointments = await transaction.appointment.findMany({
      where: { source: AppointmentSource.SCHEDULED, type: { not: AppointmentType.EMERGENCY }, status: { in: [AppointmentStatus.SCHEDULED, AppointmentStatus.CONFIRMED, AppointmentStatus.WAITING, AppointmentStatus.IN_CONSULTATION] } },
      select: { date: true, durationMinutes: true },
    });
    const invalid = activeAppointments.some(({ date, durationMinutes }) => clinicWeekday(date) === weekday && !appointmentFitsWorkingHours(date, dayValues, durationMinutes));
    if (!invalid) await transaction.clinicDaySchedule.upsert({ where: { weekday }, create: { weekday, ...dayValues }, update: dayValues });
    return invalid;
  });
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
