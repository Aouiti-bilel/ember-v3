"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { AppointmentSource, AppointmentStatus, AppointmentType } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { findDuplicateCandidates, normalizePatientInput, patientInputSchema } from "@/lib/patient-domain";
import { requireAuthenticatedSession } from "@/lib/auth-server";

export type WalkInState = {
  error?: string;
  duplicateCandidates?: { id: string; fullName: string; archived: boolean }[];
  values?: { patientMode: string; patientId: string; fullName: string; phone: string; dateOfBirth: string; email: string; address: string; type: string; notes: string; queuePriority: boolean };
};

function valuesFrom(formData: FormData): NonNullable<WalkInState["values"]> {
  return {
    patientMode: String(formData.get("patientMode") ?? "existing"), patientId: String(formData.get("patientId") ?? ""),
    fullName: String(formData.get("fullName") ?? ""), phone: String(formData.get("phone") ?? ""), dateOfBirth: String(formData.get("dateOfBirth") ?? ""),
    email: String(formData.get("email") ?? ""), address: String(formData.get("address") ?? ""), type: String(formData.get("type") ?? AppointmentType.CONSULTATION),
    notes: String(formData.get("notes") ?? ""), queuePriority: formData.get("queuePriority") === "on",
  };
}

function revalidateWaitingRoom() {
  revalidatePath("/waiting-room");
  revalidatePath("/");
  revalidatePath("/calendar");
}

export async function createWalkInAction(_previous: WalkInState, formData: FormData): Promise<WalkInState> {
  await requireAuthenticatedSession();
  const values = valuesFrom(formData);
  if (!["existing", "new"].includes(values.patientMode)) return { error: "Choose a patient option.", values };
  if (![AppointmentType.CONSULTATION, AppointmentType.FOLLOW_UP, AppointmentType.CHECK_UP, AppointmentType.EMERGENCY].includes(values.type as AppointmentType)) return { error: "Choose a valid appointment type.", values };
  if (values.notes.length > 2000) return { error: "Notes must be 2,000 characters or fewer.", values };
  const type = values.type as AppointmentType;
  if (values.queuePriority && type !== AppointmentType.EMERGENCY) return { error: "Only emergency patients can be prioritized.", values };

  let patientId = values.patientId;
  let patientInput: ReturnType<typeof normalizePatientInput> | undefined;
  if (values.patientMode === "new") {
    const parsed = patientInputSchema.safeParse({ fullName: values.fullName, phone: values.phone, dateOfBirth: values.dateOfBirth, email: values.email, address: values.address });
    if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the new patient details.", values };
    try { patientInput = normalizePatientInput(parsed.data); }
    catch (error) { return { error: error instanceof Error ? error.message : "Check the patient details.", values }; }
    const matches = [];
    if (patientInput.normalizedPhone) matches.push({ normalizedPhone: patientInput.normalizedPhone });
    if (patientInput.dateOfBirth) matches.push({ normalizedFullName: patientInput.normalizedFullName, dateOfBirth: patientInput.dateOfBirth });
    const possibleDuplicates = matches.length ? await prisma.patient.findMany({ where: { OR: matches }, select: { id: true, fullName: true, normalizedPhone: true, dateOfBirth: true, archivedAt: true } }) : [];
    const duplicates = findDuplicateCandidates(patientInput, possibleDuplicates);
    if (duplicates.length && formData.get("confirmDuplicates") !== "true") {
      return { duplicateCandidates: duplicates.map(({ id, fullName, archivedAt }) => ({ id, fullName, archived: Boolean(archivedAt) })), values };
    }
  } else {
    const patient = await prisma.patient.findUnique({ where: { id: patientId }, select: { archivedAt: true } });
    if (!patient) return { error: "Choose an existing patient or register a new one.", values };
    if (patient.archivedAt) return { error: "Archived patients cannot receive new appointments.", values };
  }

  const arrivedAt = new Date();
  let appointmentId: string;
  try {
    const created = await prisma.$transaction(async (transaction) => {
      if (patientInput) {
        const patient = await transaction.patient.create({ data: patientInput, select: { id: true } });
        patientId = patient.id;
      }
      return transaction.appointment.create({ data: {
        patientId, date: arrivedAt, arrivedAt, type, source: AppointmentSource.WALK_IN,
        status: AppointmentStatus.WAITING, queuePriority: type === AppointmentType.EMERGENCY && values.queuePriority,
        notes: values.notes.trim() || null,
      }, select: { id: true } });
    });
    appointmentId = created.id;
  } catch {
    return { error: "The arrival could not be saved. Refresh the page and try again.", values };
  }
  revalidateWaitingRoom();
  redirect(`/waiting-room?created=${appointmentId}`);
}

export async function setEmergencyPriorityAction(appointmentId: string, formData: FormData) {
  await requireAuthenticatedSession();
  const priority = formData.get("priority") === "true";
  const appointment = await prisma.appointment.findUniqueOrThrow({ where: { id: appointmentId }, select: { type: true, status: true } });
  if (appointment.type !== AppointmentType.EMERGENCY || appointment.status !== AppointmentStatus.WAITING) redirect("/waiting-room");
  await prisma.appointment.update({ where: { id: appointmentId }, data: { queuePriority: priority } });
  revalidateWaitingRoom();
  redirect("/waiting-room");
}
