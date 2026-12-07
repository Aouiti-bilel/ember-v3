import { describe, expect, it } from "vitest";
import { groupOverlappingAppointments } from "./calendar-domain";

describe("calendar day timeline", () => {
  it("groups overlapping appointments and keeps adjacent appointments separate", () => {
    const appointments = [
      { id: "late", date: new Date("2026-12-07T10:30:00Z"), durationMinutes: 30 },
      { id: "long", date: new Date("2026-12-07T09:00:00Z"), durationMinutes: 120 },
      { id: "overlap", date: new Date("2026-12-07T10:00:00Z"), durationMinutes: 60 },
      { id: "next", date: new Date("2026-12-07T11:00:00Z"), durationMinutes: 30 },
    ];

    expect(groupOverlappingAppointments(appointments).map((group) => group.map(({ id }) => id))).toEqual([
      ["long", "overlap", "late"],
      ["next"],
    ]);
  });

  it("returns no rows for a day without appointments", () => {
    expect(groupOverlappingAppointments([])).toEqual([]);
  });
});
