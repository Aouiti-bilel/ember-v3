import "server-only";

import { AppointmentStatus, AppointmentType } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { localDateTimeToInstant } from "@/lib/appointment-domain";
import { calculateDashboardKpis } from "@/lib/dashboard-kpis";

export type DashboardMetric = {
  label: string;
  value: number;
  detail: string;
  icon: "calendar" | "check" | "clock" | "people";
  tone: "blue" | "green" | "amber" | "rose";
};

export type VisitTypeCount = { label: AppointmentType; count: number; color: string };

export function patientInitials(name: string) {
  return name.trim().split(/\s+/u).slice(0, 2).map((part) => part.slice(0, 1).toLocaleUpperCase()).join("");
}

function clinicDateKey(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Tunis", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function shiftDateKey(dateKey: string, days: number) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days, 12));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

const weekDayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const visitColors: Record<AppointmentType, string> = {
  CONSULTATION: "#347e73",
  FOLLOW_UP: "#76b8a6",
  CHECK_UP: "#f0bb67",
  EMERGENCY: "#db827f",
};

export async function getDashboardData(now = new Date()) {
  const todayKey = clinicDateKey(now);
  const tomorrowKey = shiftDateKey(todayKey, 1);
  const weekStartKey = shiftDateKey(todayKey, -6);
  const monthStartKey = `${todayKey.slice(0, 7)}-01`;
  const todayStart = localDateTimeToInstant(`${todayKey}T00:00`);
  const tomorrowStart = localDateTimeToInstant(`${tomorrowKey}T00:00`);
  const monthStart = localDateTimeToInstant(`${monthStartKey}T00:00`);

  const [periodAppointments, waitingAppointments, nextAppointment] = await Promise.all([
    prisma.appointment.findMany({
      where: { date: { gte: localDateTimeToInstant(`${weekStartKey}T00:00`), lt: tomorrowStart } },
      orderBy: [{ date: "asc" }, { id: "asc" }],
      include: { patient: { select: { fullName: true } } },
    }),
    prisma.appointment.findMany({
      where: { status: AppointmentStatus.WAITING },
      orderBy: [{ queuePriority: "desc" }, { arrivedAt: "asc" }, { id: "asc" }],
      include: { patient: { select: { fullName: true } } },
    }),
    prisma.appointment.findFirst({
      where: {
        date: { gte: now },
        status: { in: [AppointmentStatus.SCHEDULED, AppointmentStatus.CONFIRMED] },
      },
      orderBy: [{ date: "asc" }, { id: "asc" }],
      include: { patient: { select: { fullName: true } } },
    }),
  ]);

  const todayAppointments = periodAppointments.filter((appointment) => appointment.date >= todayStart);
  const kpis = calculateDashboardKpis(todayAppointments.map(({ status }) => status), waitingAppointments.length);
  const dashboardMetrics: DashboardMetric[] = [
    { label: "Today's Appointments", value: kpis.today, detail: "Across today's schedule", icon: "calendar", tone: "blue" },
    { label: "Completed", value: kpis.completed, detail: "Visits completed today", icon: "check", tone: "green" },
    { label: "Remaining", value: kpis.remaining, detail: "Appointments still ahead", icon: "clock", tone: "amber" },
    { label: "Waiting Patients", value: kpis.waiting, detail: "Currently in the waiting room", icon: "people", tone: "rose" },
  ];

  const weeklyAppointments = Array.from({ length: 7 }, (_, index) => {
    const key = shiftDateKey(weekStartKey, index);
    const weekday = new Date(`${key}T12:00:00Z`).getUTCDay();
    return {
      day: weekDayLabels[weekday],
      count: periodAppointments.filter((appointment) => clinicDateKey(appointment.date) === key).length,
    };
  });

  const monthCompleted = await prisma.appointment.groupBy({
    by: ["type"],
    where: { date: { gte: monthStart, lt: tomorrowStart }, status: AppointmentStatus.COMPLETED },
    _count: { _all: true },
  });
  const visitOverview: VisitTypeCount[] = Object.values(AppointmentType).map((type) => ({
    label: type,
    count: monthCompleted.find((item) => item.type === type)?._count._all ?? 0,
    color: visitColors[type],
  }));

  return {
    dashboardMetrics,
    todayAppointments: todayAppointments.map((appointment) => ({
      id: appointment.id,
      date: appointment.date,
      patient: appointment.patient.fullName,
      initials: patientInitials(appointment.patient.fullName),
      type: appointment.type,
      status: appointment.status,
    })),
    weeklyAppointments,
    visitOverview,
    waitingPatients: waitingAppointments.map((appointment, index) => ({
      id: appointment.id,
      name: appointment.patient.fullName,
      initials: patientInitials(appointment.patient.fullName),
      since: appointment.arrivedAt,
      color: appointment.queuePriority ? "rose" : ["lilac", "peach", "blue"][index % 3],
    })),
    nextConsultation: nextAppointment ? {
      id: nextAppointment.id,
      date: nextAppointment.date,
      patient: nextAppointment.patient.fullName,
      initials: patientInitials(nextAppointment.patient.fullName),
      type: nextAppointment.type,
    } : null,
  };
}

export type DashboardData = Awaited<ReturnType<typeof getDashboardData>>;
