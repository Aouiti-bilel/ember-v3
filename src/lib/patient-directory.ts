export type PatientStatusFilter = "all" | "active" | "archived";
export const PATIENT_PAGE_SIZES = [10, 20, 50] as const;
export type PatientPageSize = (typeof PATIENT_PAGE_SIZES)[number];

export function normalizePatientPage(value: string | undefined) {
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}

export function normalizePatientPageSize(value: string | undefined): PatientPageSize {
  const size = Number(value);
  return PATIENT_PAGE_SIZES.find((pageSize) => pageSize === size) ?? 20;
}

export function getPatientPagination(requestedPage: number, pageSize: PatientPageSize, total: number) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, requestedPage), pageCount);
  return { page, pageSize, pageCount, total, skip: (page - 1) * pageSize };
}

export function patientDirectoryHref({ query, status, pageSize, page = 1 }: { query: string; status: PatientStatusFilter; pageSize: PatientPageSize; page?: number }) {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (status !== "all") params.set("status", status);
  if (pageSize !== 20) params.set("pageSize", String(pageSize));
  if (page > 1) params.set("page", String(page));
  const search = params.toString();
  return `/patients${search ? `?${search}` : ""}`;
}
