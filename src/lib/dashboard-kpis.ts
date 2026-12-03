import { AppointmentStatus } from "@/generated/prisma/enums";

const remainingExcludedStatuses: readonly AppointmentStatus[] = [
  AppointmentStatus.COMPLETED,
  AppointmentStatus.CANCELLED,
  AppointmentStatus.NO_SHOW,
  AppointmentStatus.LEFT,
];

export function calculateDashboardKpis(todayStatuses: readonly AppointmentStatus[], waitingCount: number) {
  return {
    today: todayStatuses.length,
    completed: todayStatuses.filter((status) => status === AppointmentStatus.COMPLETED).length,
    remaining: todayStatuses.filter((status) => !remainingExcludedStatuses.includes(status)).length,
    waiting: waitingCount,
  };
}
