import Link from "next/link";
import { AppointmentStatus } from "@/generated/prisma/enums";
import { instantToLocalDateTime, localDateTimeToInstant } from "@/lib/appointment-domain";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/i18n/config";
import { getRequestLocale } from "@/i18n/server";
import { translate } from "@/i18n/messages";
import { requireAuthenticatedSession } from "@/lib/auth-server";

export const dynamic = "force-dynamic";

const statusLabels: Record<AppointmentStatus, string> = {
  SCHEDULED: "Pending confirmation", CONFIRMED: "Booked", WAITING: "Waiting", IN_CONSULTATION: "In consultation",
  COMPLETED: "Completed", CANCELLED: "Cancelled", NO_SHOW: "No-show", LEFT: "Left",
};

function dateKey(date: Date) { return instantToLocalDateTime(date).slice(0, 10); }
function addDays(key: string, count: number) {
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + count));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}
function startOfWeek(key: string, weekStartsOn: 0 | 1) {
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return addDays(key, -((date.getUTCDay() - weekStartsOn + 7) % 7));
}
function localDateLabel(locale: Awaited<ReturnType<typeof getRequestLocale>>, key: string, options: Intl.DateTimeFormatOptions) {
  return formatDateTime(locale, localDateTimeToInstant(`${key}T12:00`), options);
}
function safeDate(value: string | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return dateKey(new Date());
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value ? value : dateKey(new Date());
}

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ view?: string; date?: string }> }) {
  await requireAuthenticatedSession();
  const query = await searchParams;
  const locale = await getRequestLocale();
  const t = (key: string) => translate(locale, key);
  const view = query.view === "week" ? "week" : "month";
  const selected = safeDate(query.date);
  const [year, month] = selected.split("-").map(Number);
  const weekStartsOn = locale === "ar" ? 0 : 1;
  const rangeStartKey = view === "month" ? startOfWeek(`${year}-${String(month).padStart(2, "0")}-01`, weekStartsOn) : startOfWeek(selected, weekStartsOn);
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
  return <main className="patient-page calendar-page"><header className="patient-page-header"><Link href="/" className="patient-back"><span className="directional-arrow" aria-hidden="true">←</span>{t("Dashboard")}</Link><span className="patient-eyebrow">{t("Schedule")}</span><h1>{t("Appointments calendar")}</h1><p>{t("Appointments use configurable durations and Africa/Tunis time.")}</p></header>
    <div className="calendar-toolbar"><div className="calendar-view-switch"><Link aria-current={view === "month" ? "page" : undefined} href={`/calendar?view=month&date=${selected}`}>{t("Month")}</Link><Link aria-current={view === "week" ? "page" : undefined} href={`/calendar?view=week&date=${selected}`}>{t("7 days")}</Link></div><div className="calendar-actions"><Link className="button button-secondary" href={`/calendar?view=${view}&date=${previousDate}`} aria-label={t("Previous period")}><span aria-hidden="true">‹</span></Link><form action="/calendar"><input type="hidden" name="view" value={view} /><label className="sr-only" htmlFor="calendar-date">{t("Choose date")}</label><input id="calendar-date" name="date" type="date" dir="ltr" defaultValue={selected} /><button className="button button-secondary" type="submit">{t("Go")}</button></form><Link className="button button-secondary" href={`/calendar?view=${view}&date=${nextDate}`} aria-label={t("Next period")}><span aria-hidden="true">›</span></Link></div><div className="calendar-create-links"><Link href="/clinic-hours">{t("Working hours")}</Link><Link className="button" href="/appointments/new">{t("New appointment")}</Link></div></div>
    <section className={`calendar-grid ${view === "week" ? "calendar-week" : "calendar-month"}`} aria-label={`${t(view === "month" ? "Monthly" : "Seven-day")} ${t("Appointments calendar")}`}>
      {view === "month" && <div className="calendar-weekday-headings">{(locale === "ar" ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]).map((day) => <span key={day}>{t(day)}</span>)}</div>}
      {dayKeys.map((key) => {
        const dailyAppointments = appointmentsByDay.get(key) ?? [];
        const inMonth = key.slice(0, 7) === `${year}-${String(month).padStart(2, "0")}`;
        return <div className={`calendar-day ${view === "month" && !inMonth ? "calendar-day-outside" : ""}`} key={key}>
          <h2><time dateTime={key} dir="auto" className="bidi-isolate">{localDateLabel(locale, key, view === "month" ? { day: "numeric" } : { weekday: "long", month: "short", day: "numeric" })}</time></h2>
          {dailyAppointments.length === 0 ? <p className="calendar-no-appointments">{t("No appointments")}</p> : <ul>{dailyAppointments.map((appointment) => <li key={appointment.id}><Link href={`/appointments/${appointment.id}`}><time dir="auto" lang={locale} className="bidi-isolate">{formatDateTime(locale, appointment.date, { timeStyle: "short" })}</time><strong dir="auto">{appointment.patient.fullName}</strong><span>{t(statusLabels[appointment.status])}</span></Link></li>)}</ul>}
        </div>;
      })}
    </section>
  </main>;
}
