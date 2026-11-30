import Link from "next/link";
import { AppointmentStatus } from "@/generated/prisma/enums";
import { instantToLocalDateTime, localDateTimeToInstant } from "@/lib/appointment-domain";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const statusLabels: Record<AppointmentStatus, string> = {
  SCHEDULED: "Scheduled", CONFIRMED: "Confirmed", WAITING: "Waiting", IN_CONSULTATION: "In consultation",
  COMPLETED: "Completed", CANCELLED: "Cancelled", NO_SHOW: "No-show", LEFT: "Left",
};

function dateKey(date: Date) { return instantToLocalDateTime(date).slice(0, 10); }
function addDays(key: string, count: number) {
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + count));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}
function startOfWeek(key: string) {
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return addDays(key, -((date.getUTCDay() + 6) % 7));
}
function localDateLabel(key: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-TN", { ...options, timeZone: "Africa/Tunis" }).format(localDateTimeToInstant(`${key}T12:00`));
}
function safeDate(value: string | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return dateKey(new Date());
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value ? value : dateKey(new Date());
}

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ view?: string; date?: string }> }) {
  const query = await searchParams;
  const view = query.view === "week" ? "week" : "month";
  const selected = safeDate(query.date);
  const [year, month] = selected.split("-").map(Number);
  const rangeStartKey = view === "month" ? startOfWeek(`${year}-${String(month).padStart(2, "0")}-01`) : startOfWeek(selected);
  const rangeEndKey = addDays(rangeStartKey, view === "month" ? 42 : 7);
  const rangeStart = localDateTimeToInstant(`${rangeStartKey}T00:00`);
  const rangeEnd = localDateTimeToInstant(`${rangeEndKey}T00:00`);
  const appointments = await prisma.appointment.findMany({
    where: { date: { gte: rangeStart, lt: rangeEnd } },
    orderBy: { date: "asc" },
    include: { patient: { select: { fullName: true } } },
  });
  const appointmentsByDay = new Map<string, typeof appointments>();
  for (const appointment of appointments) {
    const key = dateKey(appointment.date);
    appointmentsByDay.set(key, [...(appointmentsByDay.get(key) ?? []), appointment]);
  }
  const dayKeys = Array.from({ length: view === "month" ? 42 : 7 }, (_, index) => addDays(rangeStartKey, index));
  const previousDate = view === "month" ? `${month === 1 ? year - 1 : year}-${String(month === 1 ? 12 : month - 1).padStart(2, "0")}-01` : addDays(selected, -7);
  const nextDate = view === "month" ? `${month === 12 ? year + 1 : year}-${String(month === 12 ? 1 : month + 1).padStart(2, "0")}-01` : addDays(selected, 7);
  return <main className="patient-page calendar-page"><header className="patient-page-header"><Link href="/" className="patient-back">← Dashboard</Link><span className="patient-eyebrow">SCHEDULE</span><h1>Appointments calendar</h1><p>Scheduled, 30-minute appointments in Africa/Tunis time.</p></header>
    <div className="calendar-toolbar"><div className="calendar-view-switch"><Link aria-current={view === "month" ? "page" : undefined} href={`/calendar?view=month&date=${selected}`}>Month</Link><Link aria-current={view === "week" ? "page" : undefined} href={`/calendar?view=week&date=${selected}`}>7 days</Link></div><div className="calendar-actions"><Link className="button button-secondary" href={`/calendar?view=${view}&date=${previousDate}`} aria-label="Previous period">‹</Link><form action="/calendar"><input type="hidden" name="view" value={view} /><label className="sr-only" htmlFor="calendar-date">Choose date</label><input id="calendar-date" name="date" type="date" defaultValue={selected} /><button className="button button-secondary" type="submit">Go</button></form><Link className="button button-secondary" href={`/calendar?view=${view}&date=${nextDate}`} aria-label="Next period">›</Link></div><div className="calendar-create-links"><Link href="/clinic-hours">Working hours</Link><Link className="button" href="/appointments/new">New appointment</Link></div></div>
    <section className={`calendar-grid ${view === "week" ? "calendar-week" : "calendar-month"}`} aria-label={`${view === "month" ? "Monthly" : "Seven-day"} appointment calendar`}>
      {view === "month" && <div className="calendar-weekday-headings">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <span key={day}>{day}</span>)}</div>}
      {dayKeys.map((key) => {
        const dailyAppointments = appointmentsByDay.get(key) ?? [];
        const inMonth = key.slice(0, 7) === `${year}-${String(month).padStart(2, "0")}`;
        return <div className={`calendar-day ${view === "month" && !inMonth ? "calendar-day-outside" : ""}`} key={key}>
          <h2><time dateTime={key}>{localDateLabel(key, view === "month" ? { day: "numeric" } : { weekday: "long", month: "short", day: "numeric" })}</time></h2>
          {dailyAppointments.length === 0 ? <p className="calendar-no-appointments">No appointments</p> : <ul>{dailyAppointments.map((appointment) => <li key={appointment.id}><Link href={`/appointments/${appointment.id}`}><time>{new Intl.DateTimeFormat("en-TN", { timeStyle: "short", timeZone: "Africa/Tunis" }).format(appointment.date)}</time><strong>{appointment.patient.fullName}</strong><span>{statusLabels[appointment.status]}</span></Link></li>)}</ul>}
        </div>;
      })}
    </section>
  </main>;
}
