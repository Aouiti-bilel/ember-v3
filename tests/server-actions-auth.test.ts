import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const databaseTouches = vi.fn();
  const prisma = new Proxy({}, {
    get(_target, model) {
      databaseTouches(model);
      return new Proxy({}, { get: () => vi.fn() });
    },
  });
  return { databaseTouches, prisma, requireAuth: vi.fn() };
});

vi.mock("@/lib/auth-server", () => ({ requireAuthenticatedSession: mocks.requireAuth }));
vi.mock("@/lib/prisma", () => ({ prisma: mocks.prisma }));

import {
  changeAppointmentStatusAction,
  createAppointmentAction,
  saveClinicDayAction,
  updateAppointmentAction,
} from "@/app/appointments/actions";
import { archivePatientAction, createPatientAction, updatePatientAction } from "@/app/patients/actions";
import { createWalkInAction, setEmergencyPriorityAction } from "@/app/waiting-room/actions";

const directActions = [
  ["create appointment", () => createAppointmentAction({}, new FormData())],
  ["update appointment", () => updateAppointmentAction("appointment-id", {}, new FormData())],
  ["change appointment status", () => changeAppointmentStatusAction("appointment-id", new FormData())],
  ["save clinic hours", () => saveClinicDayAction(1, {}, new FormData())],
  ["create patient", () => createPatientAction({}, new FormData())],
  ["update patient", () => updatePatientAction("patient-id", {}, new FormData())],
  ["archive patient", () => archivePatientAction("patient-id")],
  ["create walk-in", () => createWalkInAction({}, new FormData())],
  ["set emergency priority", () => setEmergencyPriorityAction("appointment-id", new FormData())],
] as const;

describe("Server Action authentication boundary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAuth.mockRejectedValue(new Error("UNAUTHENTICATED"));
  });

  it.each(directActions)("rejects direct unauthenticated %s calls before database access", async (_name, invoke) => {
    await expect(invoke()).rejects.toThrow("UNAUTHENTICATED");
    expect(mocks.requireAuth).toHaveBeenCalledOnce();
    expect(mocks.databaseTouches).not.toHaveBeenCalled();
  });
});
