import { describe, expect, it } from "vitest";
import { getPatientPagination, normalizePatientPage, normalizePatientPageSize, patientDirectoryHref } from "./patient-directory";
import { buildPatientWhere } from "./patient-directory-query";

describe("patient directory search and pagination", () => {
  it("searches normalized names, raw and normalized phone numbers, and email before pagination", () => {
    expect(buildPatientWhere("  Élodie  ", "all")).toEqual({
      OR: [
        { normalizedFullName: { contains: "élodie" } },
        { phone: { contains: "Élodie", mode: "insensitive" } },
        { email: { contains: "Élodie", mode: "insensitive" } },
      ],
    });
    expect(buildPatientWhere("+216 20", "all").OR).toContainEqual({ normalizedPhone: { contains: "21620" } });
    expect(buildPatientWhere("maya@example.test", "all").OR).toContainEqual({ email: { contains: "maya@example.test", mode: "insensitive" } });
    expect(buildPatientWhere("Maya", "all").OR).toContainEqual({ normalizedFullName: { contains: "maya" } });
    const nameSearch = buildPatientWhere("Maya", "all");
    expect(getPatientPagination(1, 10, 25).skip).toBe(0);
    expect(getPatientPagination(2, 10, 25).skip).toBe(10);
    expect(nameSearch).toEqual(buildPatientWhere("Maya", "all"));
  });

  it("filters active and archived records without changing search conditions", () => {
    expect(buildPatientWhere("Maya", "active")).toEqual({ archivedAt: null, OR: expect.any(Array) });
    expect(buildPatientWhere("Maya", "archived")).toEqual({ archivedAt: { not: null }, OR: expect.any(Array) });
    expect(buildPatientWhere("", "active")).toEqual({ archivedAt: null });
    expect(buildPatientWhere("", "archived")).toEqual({ archivedAt: { not: null } });
  });

  it("clamps invalid and out-of-range pagination and keeps empty results on page one", () => {
    expect(normalizePatientPage(undefined)).toBe(1);
    expect(normalizePatientPage("-2")).toBe(1);
    expect(normalizePatientPage("2.5")).toBe(1);
    expect(normalizePatientPageSize("50")).toBe(50);
    expect(normalizePatientPageSize("15")).toBe(20);
    expect(getPatientPagination(9, 10, 21)).toEqual({ page: 3, pageSize: 10, pageCount: 3, total: 21, skip: 20 });
    expect(getPatientPagination(4, 20, 0)).toEqual({ page: 1, pageSize: 20, pageCount: 1, total: 0, skip: 0 });
  });

  it("resets later pages to page one when the search changes and preserves filters during pagination", () => {
    expect(patientDirectoryHref({ query: "", status: "all", pageSize: 20, page: 6 })).toBe("/patients?page=6");
    expect(patientDirectoryHref({ query: "Maya", status: "archived", pageSize: 50, page: 1 })).toBe("/patients?q=Maya&status=archived&pageSize=50");
  });
});
