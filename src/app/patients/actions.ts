"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { canArchivePatient, findDuplicateCandidates, normalizePatientInput, patientInputSchema } from "@/lib/patient-domain";
import { requireAuthenticatedSession } from "@/lib/auth-server";

export type PatientActionState = {
  error?: string;
  fieldErrors?: Record<string, string[]>;
  duplicateCandidates?: { id: string; fullName: string; archived: boolean }[];
  values?: { fullName: string; phone: string; email: string; address: string; dateOfBirth: string };
};

function formValues(formData: FormData) {
  return {
    fullName: String(formData.get("fullName") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    email: String(formData.get("email") ?? ""),
    address: String(formData.get("address") ?? ""),
    dateOfBirth: String(formData.get("dateOfBirth") ?? ""),
  };
}

function parseForm(formData: FormData) {
  return patientInputSchema.safeParse({
    fullName: formData.get("fullName"), phone: formData.get("phone"), email: formData.get("email"),
    address: formData.get("address"), dateOfBirth: formData.get("dateOfBirth"),
  });
}

function duplicateWhere(patient: ReturnType<typeof normalizePatientInput>) {
  const matches = [];
  if (patient.normalizedPhone) matches.push({ normalizedPhone: patient.normalizedPhone });
  if (patient.dateOfBirth) matches.push({ normalizedFullName: patient.normalizedFullName, dateOfBirth: patient.dateOfBirth });
  return matches.length ? { OR: matches } : undefined;
}

export async function createPatientAction(_previous: PatientActionState, formData: FormData): Promise<PatientActionState> {
  await requireAuthenticatedSession();
  const parsed = parseForm(formData);
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]>, values: formValues(formData) };
  let patient;
  try { patient = normalizePatientInput(parsed.data); }
  catch (error) { return { error: error instanceof Error ? error.message : "Check the patient details and try again.", values: formValues(formData) }; }
  const where = duplicateWhere(patient);
  const candidates = where ? await prisma.patient.findMany({ where, select: { id: true, fullName: true, normalizedPhone: true, dateOfBirth: true, archivedAt: true } }) : [];
  const duplicates = findDuplicateCandidates(patient, candidates);
  if (duplicates.length && formData.get("confirmDuplicates") !== "true") {
    return { duplicateCandidates: duplicates.map(({ id, fullName, archivedAt }) => ({ id, fullName, archived: Boolean(archivedAt) })), values: formValues(formData) };
  }
  const created = await prisma.patient.create({ data: patient });
  revalidatePath("/patients");
  redirect(`/patients/${created.id}`);
}

export async function updatePatientAction(patientId: string, _previous: PatientActionState, formData: FormData): Promise<PatientActionState> {
  await requireAuthenticatedSession();
  const parsed = parseForm(formData);
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]>, values: formValues(formData) };
  let patient;
  try { patient = normalizePatientInput(parsed.data); }
  catch (error) { return { error: error instanceof Error ? error.message : "Check the patient details and try again.", values: formValues(formData) }; }
  const where = duplicateWhere(patient);
  const candidates = where ? await prisma.patient.findMany({ where, select: { id: true, fullName: true, normalizedPhone: true, dateOfBirth: true, archivedAt: true } }) : [];
  const duplicates = findDuplicateCandidates(patient, candidates, patientId);
  if (duplicates.length && formData.get("confirmDuplicates") !== "true") {
    return { duplicateCandidates: duplicates.map(({ id, fullName, archivedAt }) => ({ id, fullName, archived: Boolean(archivedAt) })), values: formValues(formData) };
  }
  await prisma.patient.update({ where: { id: patientId }, data: { ...patient, phone: patient.phone ?? null, normalizedPhone: patient.normalizedPhone ?? null, email: patient.email ?? null, address: patient.address ?? null, dateOfBirth: patient.dateOfBirth ?? null } });
  revalidatePath("/patients");
  revalidatePath(`/patients/${patientId}`);
  redirect(`/patients/${patientId}`);
}

export async function archivePatientAction(patientId: string) {
  await requireAuthenticatedSession();
  const patient = await prisma.patient.findUniqueOrThrow({ where: { id: patientId }, select: { archivedAt: true, appointments: { select: { status: true } } } });
  if (patient.archivedAt) return;
  if (!canArchivePatient(patient.appointments.map(({ status }) => status))) redirect(`/patients/${patientId}?archive=blocked`);
  try { await prisma.patient.update({ where: { id: patientId }, data: { archivedAt: new Date() } }); }
  catch { redirect(`/patients/${patientId}?archive=blocked`); }
  revalidatePath("/patients");
  revalidatePath(`/patients/${patientId}`);
  redirect(`/patients/${patientId}?archived=1`);
}
