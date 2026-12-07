import type { Prisma } from "@/generated/prisma/client";
import { normalizeFullName } from "./patient-domain";
import type { PatientStatusFilter } from "./patient-directory";

export function buildPatientWhere(search: string, status: PatientStatusFilter): Prisma.PatientWhereInput {
  const query = search.trim().slice(0, 120);
  const nameQuery = normalizeFullName(query);
  const phoneDigits = query.replace(/\D/gu, "");
  return {
    ...(status === "active" ? { archivedAt: null } : status === "archived" ? { archivedAt: { not: null } } : {}),
    ...(query ? {
      OR: [
        { normalizedFullName: { contains: nameQuery } },
        { phone: { contains: query, mode: "insensitive" } },
        { email: { contains: query, mode: "insensitive" } },
        ...(phoneDigits ? [{ normalizedPhone: { contains: phoneDigits } }] : []),
      ],
    } : {}),
  };
}
