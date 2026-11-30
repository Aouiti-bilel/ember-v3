import { AppointmentStatus } from "@/generated/prisma/enums";

export type DashboardMetric = {
  label: string;
  value: number;
  detail: string;
  icon: "calendar" | "check" | "clock" | "people";
  tone: "blue" | "green" | "amber" | "rose";
};

export type Appointment = {
  id: string;
  time: string;
  patient: string;
  initials: string;
  reason: string;
  status: "Completed" | "In consultation" | "Upcoming";
};

export type VisitTypeCount = { label: string; count: number; color: string };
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

export function patientInitials(name: string) {
  return name.trim().split(/\s+/u).slice(0, 2).map((part) => part.slice(0, 1).toLocaleUpperCase()).join("");
}

// Approved Phase 1 preview data remains in place until the dashboard has a protected data boundary.
export const dashboardMetrics = [
  { label: "Today's Appointments", value: 8, detail: "Across today's schedule", icon: "calendar", tone: "blue" },
  { label: "Completed", value: 3, detail: "Visits completed today", icon: "check", tone: "green" },
  { label: "Remaining", value: 5, detail: "Appointments still ahead", icon: "clock", tone: "amber" },
  { label: "Waiting Patients", value: 2, detail: "Currently in the waiting room", icon: "people", tone: "rose" },
] satisfies DashboardMetric[];

export const appointments: Appointment[] = [
  { id: "apt-1", time: "08:30", patient: "Amina Jaziri", initials: "AJ", reason: "General consultation", status: "Completed" },
  { id: "apt-2", time: "09:00", patient: "Nadia Mansour", initials: "NM", reason: "Follow-up visit", status: "Completed" },
  { id: "apt-3", time: "09:30", patient: "Youssef Ben Ali", initials: "YB", reason: "General consultation", status: "Completed" },
  { id: "apt-4", time: "10:00", patient: "Salma Gharbi", initials: "SG", reason: "Routine check-up", status: "Upcoming" },
  { id: "apt-5", time: "10:30", patient: "Amine Trabelsi", initials: "AT", reason: "Follow-up visit", status: "Upcoming" },
  { id: "apt-6", time: "11:00", patient: "Meriem Khelifi", initials: "MK", reason: "General consultation", status: "Upcoming" },
  { id: "apt-7", time: "11:30", patient: "Hana Charfi", initials: "HC", reason: "Routine check-up", status: "Upcoming" },
  { id: "apt-8", time: "12:00", patient: "Sami Jabri", initials: "SJ", reason: "Follow-up visit", status: "Upcoming" },
];

const todayLabel = new Intl.DateTimeFormat("en", { weekday: "short" }).format(new Date());

const weeklyAppointmentBaseline = [
  { day: "Mon", count: 7 },
  { day: "Tue", count: 10 },
  { day: "Wed", count: 8 },
  { day: "Thu", count: 12 },
  { day: "Fri", count: 9 },
  { day: "Sat", count: 5 },
  { day: "Sun", count: 3 },
];

export const weeklyAppointments = weeklyAppointmentBaseline.map((item) => ({
  ...item,
  count: item.day === todayLabel ? 8 : item.count,
}));

export const visitOverview: VisitTypeCount[] = [
  { label: "General", count: 18, color: "#347e73" },
  { label: "Follow-up", count: 12, color: "#76b8a6" },
  { label: "Routine", count: 8, color: "#f0bb67" },
];

export const waitingPatients = [
  { initials: "SG", name: "Salma Gharbi", since: "Waiting 12 min", color: "lilac" },
  { initials: "MK", name: "Meriem Khelifi", since: "Waiting 5 min", color: "peach" },
];

export const nextConsultation = {
  time: "10:00",
  patient: "Salma Gharbi",
  initials: "SG",
  reason: "Routine check-up",
  note: "Routine check-up",
};
