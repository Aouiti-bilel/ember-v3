import { describe, expect, it } from "vitest";
import { AppointmentStatus } from "@/generated/prisma/enums";
import { canArchivePatient, findDuplicateCandidates, normalizeFullName, normalizePatientInput, normalizePhone, patientInputSchema } from "./patient-domain";

describe("patient domain rules", () => {
  it("normalizes Unicode names without removing accents or punctuation", () => {
    expect(normalizeFullName("  ÉLODIE   D’Ávila-Smith  ")).toBe("élodie d’ávila-smith");
    expect(normalizeFullName("Cafe\u0301")).toBe("café");
  });

  it("requires a full name and validates optional dates", () => {
    expect(patientInputSchema.safeParse({ fullName: "  " }).success).toBe(false);
    expect(patientInputSchema.safeParse({ fullName: "Maya Example", dateOfBirth: "2020-02-30" }).success).toBe(false);
    expect(patientInputSchema.safeParse({ fullName: "Maya Example" }).success).toBe(true);
  });

  it("normalizes Tunisian and international phone numbers", () => {
    expect(normalizePhone("20 123 456")).toBe("+21620123456");
    expect(normalizePhone("+33 6 12 34 56 78")).toBe("+33612345678");
  });

  it("warns on normalized phone or normalized full name plus date of birth", () => {
    const patient = normalizePatientInput({ fullName: "Maya  Ben Salem", phone: "+21620123456", email: undefined, address: undefined, dateOfBirth: "1990-04-03" });
    const candidates = [
      { id: "phone-match", fullName: "Other Name", normalizedPhone: "+21620123456", dateOfBirth: null, archivedAt: null },
      { id: "name-match", fullName: "MAYA BEN SALEM", normalizedPhone: null, dateOfBirth: "1990-04-03", archivedAt: new Date() },
      { id: "different", fullName: "Maya Ben Salem", normalizedPhone: null, dateOfBirth: "1991-04-03", archivedAt: null },
    ];
    expect(findDuplicateCandidates(patient, candidates).map(({ id }) => id)).toEqual(["phone-match", "name-match"]);
  });

  it("allows archiving only when all appointment statuses are terminal, including LEFT", () => {
    expect(canArchivePatient([])).toBe(true);
    expect(canArchivePatient([AppointmentStatus.LEFT, AppointmentStatus.COMPLETED])).toBe(true);
    expect(canArchivePatient([AppointmentStatus.WAITING, AppointmentStatus.LEFT])).toBe(false);
  });
});
