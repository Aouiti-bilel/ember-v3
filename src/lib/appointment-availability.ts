import { AppointmentSource, AppointmentStatus, AppointmentType } from "@/generated/prisma/enums";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { DEFAULT_APPOINTMENT_MINUTES, generateAppointmentSlots, clinicWeekday, localDateTimeToInstant } from "@/lib/appointment-domain";
export type { AppointmentSlot } from "@/lib/appointment-domain";

export async function getAppointmentSlots(dateKey: string, database: PrismaClient | Prisma.TransactionClient = prisma, excludeAppointmentId?: string, requestedDurationMinutes?: number) {
  const date = localDateTimeToInstant(`${dateKey}T00:00`);
  const [year, month, day] = dateKey.split("-").map(Number);
  const nextLocalDate = new Date(Date.UTC(year, month - 1, day + 1));
  const nextDateKey = `${nextLocalDate.getUTCFullYear()}-${String(nextLocalDate.getUTCMonth() + 1).padStart(2, "0")}-${String(nextLocalDate.getUTCDate()).padStart(2, "0")}`;
  const nextDate = localDateTimeToInstant(`${nextDateKey}T00:00`);
  const databaseDate = new Date(`${dateKey}T00:00:00.000Z`);
  const weekday = clinicWeekday(date);
  const [weeklySchedule, override, settings, appointments, blockedPeriods] = await Promise.all([
    database.clinicDaySchedule.findUnique({ where: { weekday } }),
    database.clinicDateOverride.findUnique({ where: { date: databaseDate } }),
    database.clinicSettings.findUnique({ where: { id: "clinic" } }),
    database.appointment.findMany({
      where: {
        id: excludeAppointmentId ? { not: excludeAppointmentId } : undefined,
        source: AppointmentSource.SCHEDULED,
        type: { not: AppointmentType.EMERGENCY },
        status: { in: [AppointmentStatus.SCHEDULED, AppointmentStatus.CONFIRMED, AppointmentStatus.WAITING, AppointmentStatus.IN_CONSULTATION] },
        date: { gte: new Date(date.getTime() - 240 * 60_000), lt: nextDate },
      },
      select: { date: true, durationMinutes: true, status: true },
    }),
    database.clinicBlockedPeriod.findMany({ where: { startsAt: { lt: nextDate }, endsAt: { gt: date } }, select: { startsAt: true, endsAt: true } }),
  ]);
  const schedule = override ? override : weeklySchedule;
  return {
    durationMinutes: requestedDurationMinutes ?? settings?.appointmentDurationMinutes ?? DEFAULT_APPOINTMENT_MINUTES,
    slots: generateAppointmentSlots({ dateKey, schedule, durationMinutes: requestedDurationMinutes ?? settings?.appointmentDurationMinutes, appointments, blockedPeriods }),
  };
}
