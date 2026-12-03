import { describe, expect, it } from "vitest";
import { AppointmentStatus } from "@/generated/prisma/enums";
import { calculateDashboardKpis } from "./dashboard-kpis";

describe("dashboard KPI definitions", () => {
  it("counts today's appointments, completed, remaining, and current waiting patients", () => {
    const result = calculateDashboardKpis([
      AppointmentStatus.SCHEDULED,
      AppointmentStatus.CONFIRMED,
      AppointmentStatus.WAITING,
      AppointmentStatus.IN_CONSULTATION,
      AppointmentStatus.COMPLETED,
      AppointmentStatus.CANCELLED,
      AppointmentStatus.NO_SHOW,
      AppointmentStatus.LEFT,
    ], 2);
    expect(result).toEqual({ today: 8, completed: 1, remaining: 4, waiting: 2 });
  });
});
