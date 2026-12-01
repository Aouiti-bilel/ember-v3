"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { AppointmentSource, AppointmentStatus, AppointmentType } from "@/generated/prisma/enums";
import { APPOINTMENT_MINUTES, appointmentFitsWorkingHours, appointmentInputSchema, canTransitionAppointment, clinicDayInputSchema, clinicWeekday, localDateTimeToInstant } from "@/lib/appointment-domain";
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

function valuesFrom(formData: FormData): NonNullable<AppointmentActionState["values"]> {
  return {
    patientId: String(formData.get("patientId") ?? ""),
    dateTime: String(formData.get("dateTime") ?? ""),
    type: String(formData.get("type") ?? AppointmentType.CONSULTATION),
    notes: String(formData.get("notes") ?? ""),
  };
}

async function validateAvailability(date: Date, excludeId?: string) {
  const day = await prisma.clinicDaySchedule.findUnique({ where: { weekday: clinicWeekday(date) } });
  if (!day || !appointmentFitsWorkingHours(date, day)) return "That 30-minute appointment does not fit within clinic hours or overlaps the break.";
  const end = new Date(date.getTime() + APPOINTMENT_MINUTES * 60_000);
  const startBefore = new Date(date.getTime() - APPOINTMENT_MINUTES * 60_000);
  const overlapping = await prisma.appointment.findFirst({
    where: {
      id: excludeId ? { not: excludeId } : undefined,
      source: AppointmentSource.SCHEDULED,
      type: { not: AppointmentType.EMERGENCY },
      status: { in: [AppointmentStatus.SCHEDULED, AppointmentStatus.CONFIRMED, AppointmentStatus.WAITING, AppointmentStatus.IN_CONSULTATION] },
      date: { gt: startBefore, lt: end },
    },
    select: { id: true },
  });
  return overlapping ? "That 30-minute slot overlaps another active appointment." : undefined;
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
  const availabilityError = await validateAvailability(date);
  if (availabilityError) return { error: availabilityError, values };
  let appointmentId: string;
  try {
    const created = await prisma.appointment.create({ data: {
      patientId: parsed.data.patientId,
      date,
      type: parsed.data.type,
      source: AppointmentSource.SCHEDULED,
      status: AppointmentStatus.SCHEDULED,
      notes: parsed.data.notes || null,
    }, select: { id: true } });
    appointmentId = created.id;
  } catch {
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
  const availabilityError = await validateAvailability(date, appointmentId);
  if (availabilityError) return { error: availabilityError, values };
  try {
    await prisma.appointment.update({ where: { id: appointmentId }, data: { patientId: parsed.data.patientId, date, type: parsed.data.type, notes: parsed.data.notes || null } });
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
  const activeAppointments = await prisma.appointment.findMany({
    where: { source: AppointmentSource.SCHEDULED, type: { not: AppointmentType.EMERGENCY }, status: { in: [AppointmentStatus.SCHEDULED, AppointmentStatus.CONFIRMED, AppointmentStatus.WAITING, AppointmentStatus.IN_CONSULTATION] } },
    select: { date: true },
  });
  const invalidatesBooking = activeAppointments.some(({ date }) => clinicWeekday(date) === weekday && !appointmentFitsWorkingHours(date, {
    isOpen,
    opensAt: isOpen ? parsed.data.opensAt ?? null : null,
    closesAt: isOpen ? parsed.data.closesAt ?? null : null,
    breakStartsAt: isOpen ? parsed.data.breakStartsAt ?? null : null,
    breakEndsAt: isOpen ? parsed.data.breakEndsAt ?? null : null,
  }));
  if (invalidatesBooking) return { error: "These hours would make an existing active appointment unavailable. Keep the current hours or resolve the booking first.", values };
  await prisma.clinicDaySchedule.upsert({
    where: { weekday },
    create: { weekday, isOpen, opensAt: isOpen ? parsed.data.opensAt ?? null : null, closesAt: isOpen ? parsed.data.closesAt ?? null : null, breakStartsAt: isOpen ? parsed.data.breakStartsAt ?? null : null, breakEndsAt: isOpen ? parsed.data.breakEndsAt ?? null : null },
    update: { isOpen, opensAt: isOpen ? parsed.data.opensAt ?? null : null, closesAt: isOpen ? parsed.data.closesAt ?? null : null, breakStartsAt: isOpen ? parsed.data.breakStartsAt ?? null : null, breakEndsAt: isOpen ? parsed.data.breakEndsAt ?? null : null },
  });
  revalidatePath("/clinic-hours");
  revalidatePath("/calendar");
  return { saved: true, values };
}
