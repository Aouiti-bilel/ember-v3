import { parsePhoneNumberFromString } from "libphonenumber-js";
import { z } from "zod";
import { AppointmentStatus } from "@/generated/prisma/enums";

export const PHONE_DEFAULT_REGION = process.env.PHONE_DEFAULT_REGION || "TN";

const optionalText = z.preprocess((value) => {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}, z.string().optional());

const optionalEmail = optionalText.pipe(z.string().email("Enter a valid email address.").optional());
const optionalDateOfBirth = optionalText.pipe(
  z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD for date of birth.").refine((value) => {
    if (!value) return true;
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
  }, "Enter a valid date of birth.").optional(),
);

export const patientInputSchema = z.object({
  fullName: z.string().trim().min(1, "Full name is required.").max(160, "Full name must be 160 characters or fewer."),
  phone: optionalText,
  email: optionalEmail,
  address: optionalText.pipe(z.string().max(300, "Address must be 300 characters or fewer.").optional()),
  dateOfBirth: optionalDateOfBirth,
});

export type PatientInput = z.infer<typeof patientInputSchema>;

export function normalizeFullName(fullName: string) {
  return fullName.normalize("NFKC").toLowerCase().trim().replace(/\s+/gu, " ");
}

export function normalizePhone(phone: string | undefined, region = PHONE_DEFAULT_REGION) {
  if (!phone) return undefined;
  const parsed = parsePhoneNumberFromString(phone, region as never);
  if (!parsed?.isValid()) throw new Error("Enter a valid phone number, including its country code when outside Tunisia.");
  return parsed.number;
}

export function normalizePatientInput(input: PatientInput) {
  return {
    ...input,
    normalizedFullName: normalizeFullName(input.fullName),
    normalizedPhone: normalizePhone(input.phone),
    phone: input.phone || undefined,
    email: input.email || undefined,
    address: input.address || undefined,
    dateOfBirth: input.dateOfBirth || undefined,
  };
}

export type DuplicateCandidate = {
  id: string;
  fullName: string;
  normalizedPhone: string | null;
  dateOfBirth: string | null;
  archivedAt: Date | null;
};

export function findDuplicateCandidates(
  patient: ReturnType<typeof normalizePatientInput>,
  candidates: DuplicateCandidate[],
  excludeId?: string,
) {
  return candidates.filter((candidate) => {
    if (candidate.id === excludeId) return false;
    const phoneMatches = Boolean(patient.normalizedPhone && candidate.normalizedPhone && patient.normalizedPhone === candidate.normalizedPhone);
    const candidateName = candidate.fullName.normalize("NFKC").toLowerCase().trim().replace(/\s+/gu, " ");
    const nameAndBirthMatch = Boolean(patient.dateOfBirth && candidate.dateOfBirth === patient.dateOfBirth && candidateName === patient.normalizedFullName);
    return phoneMatches || nameAndBirthMatch;
  });
}

export const TERMINAL_APPOINTMENT_STATUSES: readonly AppointmentStatus[] = [
  AppointmentStatus.COMPLETED,
  AppointmentStatus.CANCELLED,
  AppointmentStatus.NO_SHOW,
  AppointmentStatus.LEFT,
];

export function canArchivePatient(statuses: readonly AppointmentStatus[]) {
  return statuses.every((status) => TERMINAL_APPOINTMENT_STATUSES.includes(status));
}
