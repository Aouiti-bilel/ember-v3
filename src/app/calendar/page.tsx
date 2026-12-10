import Link from "next/link";
import { AppointmentStatus } from "@/generated/prisma/enums";
import { getAppointmentSlots } from "@/lib/appointment-availability";
import { formatAppointmentDuration, instantToLocalDateTime, localDateTimeToInstant } from "@/lib/appointment-domain";
import { groupOverlappingAppointments } from "@/lib/calendar-domain";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/i18n/config";
import { getRequestLocale } from "@/i18n/server";
import { translate } from "@/i18n/messages";
import { requireAuthenticatedSession } from "@/lib/auth-server";
import { MonthOverflowDialog } from "./month-overflow-dialog";

export const dynamic = "force-dynamic";

const statusLabels: Record<AppointmentStatus, string> = {
  SCHEDULED: "Pending confirmation", CONFIRMED: "Booked", WAITING: "Waiting", IN_CONSULTATION: "In consultation",
  COMPLETED: "Completed", CANCELLED: "Cancelled", NO_SHOW: "No-show", LEFT: "Left",
};
const slotStatusLabels = { available: "Available", booked: "Booked", pending: "Pending confirmation", unavailable: "Unavailable" } as const;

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
  const view = query.view === "week" || query.view === "day" ? query.view : "month";
  const selected = safeDate(query.date);
  const [year, month] = selected.split("-").map(Number);
  const weekStartsOn = locale === "ar" ? 0 : 1;
  const rangeStartKey = view === "month" ? startOfWeek(`${year}-${String(month).padStart(2, "0")}-01`, weekStartsOn) : view === "week" ? startOfWeek(selected, weekStartsOn) : selected;
  const dayCount = view === "month" ? 42 : view === "week" ? 7 : 1;
  const rangeEndKey = addDays(view === "day" ? selected : rangeStartKey, dayCount);
  const rangeStart = localDateTimeToInstant(`${view === "day" ? selected : rangeStartKey}T00:00`);
  const rangeEnd = localDateTimeToInstant(`${rangeEndKey}T00:00`);
  const [appointments, availability] = await Promise.all([
    prisma.appointment.findMany({
      where: { date: { gte: rangeStart, lt: rangeEnd } },
      orderBy: { date: "asc" },
      include: { patient: { select: { fullName: true } } },
    }),
    getAppointmentSlots(selected),
  ]);
  const appointmentsByDay = new Map<string, typeof appointments>();
  for (const appointment of appointments) {
    const key = dateKey(appointment.date);
    const dayAppointments = appointmentsByDay.get(key);
    if (dayAppointments) dayAppointments.push(appointment);
    else appointmentsByDay.set(key, [appointment]);
  }
  const dayKeys = Array.from({ length: dayCount }, (_, index) => addDays(rangeStartKey, index));
  const previousDate = view === "month" ? `${month === 1 ? year - 1 : year}-${String(month === 1 ? 12 : month - 1).padStart(2, "0")}-01` : addDays(selected, view === "week" ? -7 : -1);
  const nextDate = view === "month" ? `${month === 12 ? year + 1 : year}-${String(month === 12 ? 1 : month + 1).padStart(2, "0")}-01` : addDays(selected, view === "week" ? 7 : 1);
  const selectedAppointments = appointmentsByDay.get(selected) ?? [];
  const overlappingGroups = groupOverlappingAppointments(selectedAppointments);
  const now = new Date();
  const periodStartKey = view === "month" ? `${year}-${String(month).padStart(2, "0")}-01` : rangeStartKey;
  const periodEndKey = view === "month" ? addDays(`${year}-${String(month).padStart(2, "0")}-01`, new Date(Date.UTC(year, month, 0)).getUTCDate()) : rangeEndKey;
  const periodAppointments = appointments.filter((appointment) => {
    const key = dateKey(appointment.date);
    return key >= periodStartKey && key < periodEndKey;
  });
  const pendingAppointments = periodAppointments.filter(({ status }) => status === AppointmentStatus.SCHEDULED).length;
  const confirmedAppointments = periodAppointments.filter(({ status }) => status === AppointmentStatus.CONFIRMED).length;
  const availableSlots = availability.slots.filter((slot) => slot.status === "available" && localDateTimeToInstant(slot.dateTime) > now).length;
  const periodLabel = view === "month" ? "This month" : view === "week" ? "This week" : "Selected day";

  return <main className="patient-page calendar-page">
    <header className="patient-page-header"><Link href="/dashboard" className="patient-back"><span className="directional-arrow" aria-hidden="true">←</span>{t("Dashboard")}</Link><span className="patient-eyebrow">{t("Schedule")}</span><h1>{t("Appointments calendar")}</h1><p>{t("Appointments use configurable durations and Africa/Tunis time.")}</p></header>
    <div className="calendar-toolbar">
      <nav className="calendar-view-switch" aria-label={t("Calendar view")}>
        <Link aria-current={view === "month" ? "page" : undefined} href={`/calendar?view=month&date=${selected}`}>{t("Month")}</Link>
        <Link aria-current={view === "week" ? "page" : undefined} href={`/calendar?view=week&date=${selected}`}>{t("7 days")}</Link>
        <Link aria-current={view === "day" ? "page" : undefined} href={`/calendar?view=day&date=${selected}`}>{t("Day")}</Link>
      </nav>
      <div className="calendar-actions calendar-period-controls">
        <Link className="button button-secondary" href={`/calendar?view=${view}&date=${previousDate}`} aria-label={t("Previous period")}><span aria-hidden="true">‹</span></Link>
        <form action="/calendar"><input type="hidden" name="view" value={view} /><label className="sr-only" htmlFor="calendar-date">{t("Choose date")}</label><input id="calendar-date" name="date" type="date" dir="ltr" defaultValue={selected} /><button className="button button-secondary" type="submit">{t("Go")}</button></form>
        <Link className="button button-secondary" href={`/calendar?view=${view}&date=${nextDate}`} aria-label={t("Next period")}><span aria-hidden="true">›</span></Link>
        <Link className="calendar-today-link" href={`/calendar?view=${view}&date=${dateKey(new Date())}`}>{t("Today")}</Link>
      </div>
      <div className="calendar-create-links"><Link href="/clinic-hours">{t("Working hours")}</Link><Link className="button" href="/appointments/new">{t("New appointment")}</Link></div>
    </div>
    <section className="calendar-metrics" aria-label={t("Calendar overview")}>
      <article className="calendar-metric"><span>{t("Appointments")}</span><strong>{periodAppointments.length}</strong><small>{t(periodLabel)}</small></article>
      <article className="calendar-metric calendar-metric-pending"><span>{t("Pending confirmation")}</span><strong>{pendingAppointments}</strong><small>{t(periodLabel)}</small></article>
      <article className="calendar-metric calendar-metric-confirmed"><span>{t("Confirmed")}</span><strong>{confirmedAppointments}</strong><small>{t(periodLabel)}</small></article>
      <article className="calendar-metric calendar-metric-available"><span>{t("Available slots")}</span><strong>{availableSlots}</strong><small>{t("On selected date")}</small></article>
    </section>
    {view === "day" ? <section className="calendar-day-view" aria-label={`${t("Daily")} ${t("Appointments calendar")}`}>
      <div className="calendar-day-view-heading"><div><span className="patient-eyebrow">{t("Daily")}</span><h2><time dateTime={selected} dir="auto" className="bidi-isolate">{localDateLabel(locale, selected, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</time></h2></div><span className="calendar-day-count">{selectedAppointments.length} {t("appointment records")}</span></div>
      <div className="calendar-day-columns">
        <section className="calendar-timeline-panel"><h3>{t("Appointment timeline")}</h3>
          {overlappingGroups.length === 0 ? <p className="calendar-no-appointments">{t("No appointments")}</p> : <ol className="calendar-timeline">
            {overlappingGroups.map((group) => <li className="calendar-timeline-row" key={group.map(({ id }) => id).join("-")}>
              <time className="calendar-timeline-time" dateTime={instantToLocalDateTime(group[0].date)} dir="auto">{formatDateTime(locale, group[0].date, { timeStyle: "short" })}</time>
              <div className={`calendar-overlap-group${group.length > 1 ? " has-overlap" : ""}`}>
                {group.map((appointment) => {
                  const endsAt = new Date(appointment.date.getTime() + appointment.durationMinutes * 60_000);
                  const statusClass = appointment.status.toLowerCase().replaceAll("_", "-");
                  return <Link className={`calendar-event calendar-event-${statusClass}`} href={`/appointments/${appointment.id}`} key={appointment.id}>
                    <span className="calendar-event-time"><time dateTime={instantToLocalDateTime(appointment.date)}>{formatDateTime(locale, appointment.date, { timeStyle: "short" })}</time><span aria-hidden="true">–</span><time dateTime={instantToLocalDateTime(endsAt)}>{formatDateTime(locale, endsAt, { timeStyle: "short" })}</time></span>
                    <strong dir="auto">{appointment.patient.fullName}</strong>
                    <span className="calendar-event-meta">{formatAppointmentDuration(appointment.durationMinutes)} <span aria-hidden="true">·</span> {t(statusLabels[appointment.status])}</span>
                  </Link>;
                })}
              </div>
            </li>)}
          </ol>}
        </section>
        <section className="calendar-availability-panel"><h3>{t("Available slots")}</h3>
          {availability.slots.length === 0 ? <p className="calendar-no-appointments">{t("No slots are available for this date.")}</p> : <ul className="calendar-slot-list">
            {availability.slots.map((slot) => {
              const past = localDateTimeToInstant(slot.dateTime) <= now;
              const status = past ? "past" : slot.status;
              const label = past ? "Past time" : slotStatusLabels[slot.status];
              const content = <><span className="calendar-slot-time"><time dateTime={slot.dateTime} dir="auto">{formatDateTime(locale, localDateTimeToInstant(slot.dateTime), { timeStyle: "short" })}</time><span aria-hidden="true">–</span><time dateTime={slot.endsAt} dir="auto">{formatDateTime(locale, localDateTimeToInstant(slot.endsAt), { timeStyle: "short" })}</time></span><span>{t(label)}</span></>;
              return <li key={slot.dateTime}>{status === "available"
                ? <Link className={`calendar-slot calendar-slot-${status}`} href={`/appointments/new?date=${selected}&time=${encodeURIComponent(slot.dateTime)}`}>{content}</Link>
                : <span className={`calendar-slot calendar-slot-${status}`} aria-disabled="true">{content}</span>}
              </li>;
            })}
          </ul>}
        </section>
      </div>
    </section> : <section className={`calendar-grid ${view === "week" ? "calendar-week" : "calendar-month"}`} aria-label={`${t(view === "month" ? "Monthly" : "Seven-day")} ${t("Appointments calendar")}`}>
      {view === "month" && <div className="calendar-weekday-headings">{(locale === "ar" ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]).map((day) => <span key={day}>{t(day)}</span>)}</div>}
      {dayKeys.map((key) => {
        const dailyAppointments = appointmentsByDay.get(key) ?? [];
        const visibleAppointments = view === "month" ? dailyAppointments.slice(0, 5) : view === "week" ? dailyAppointments.slice(0, 3) : dailyAppointments;
        const moreAppointments = dailyAppointments.length - visibleAppointments.length;
        const inMonth = key.slice(0, 7) === `${year}-${String(month).padStart(2, "0")}`;
        return <div className={`calendar-day ${view === "month" && !inMonth ? "calendar-day-outside" : ""}`} key={key}>
          <h2><Link className="calendar-day-date" href={`/calendar?view=day&date=${key}`}><time dateTime={key} dir="auto" className="bidi-isolate">{localDateLabel(locale, key, view === "month" ? { day: "numeric" } : { weekday: "long", month: "short", day: "numeric" })}</time></Link></h2>
          {view === "month" && dailyAppointments.length > 0 && <Link className="calendar-day-mobile-summary" href={`/calendar?view=day&date=${key}`} aria-label={`${localDateLabel(locale, key, { dateStyle: "full" })}: ${dailyAppointments.length} ${t("appointment records")}`}><span aria-hidden="true" className="calendar-day-mobile-dot" />{dailyAppointments.length}</Link>}
          {dailyAppointments.length === 0 ? view === "week" && <p className="calendar-no-appointments">{t("No appointments")}</p> : <ul>{visibleAppointments.map((appointment) => <li key={appointment.id}><Link className={`calendar-day-event calendar-day-event-${appointment.status.toLowerCase().replaceAll("_", "-")}`} href={`/appointments/${appointment.id}`}><time dir="auto" lang={locale} className="bidi-isolate">{formatDateTime(locale, appointment.date, { timeStyle: "short" })}</time><strong dir="auto">{appointment.patient.fullName}</strong><span>{formatAppointmentDuration(appointment.durationMinutes)} · {t(statusLabels[appointment.status])}</span></Link></li>)}</ul>}
          {view === "month" && moreAppointments > 0 && <MonthOverflowDialog
            id={`calendar-overflow-${key}`}
            dateLabel={localDateLabel(locale, key, { dateStyle: "full" })}
            title={t("More appointments")}
            moreLabel={t("more appointments")}
            moreVisualLabel={t("more")}
            closeLabel={t("Close")}
            appointments={dailyAppointments.slice(5).map((appointment) => {
              const endsAt = new Date(appointment.date.getTime() + appointment.durationMinutes * 60_000);
              return {
                id: appointment.id,
                statusClass: appointment.status.toLowerCase().replaceAll("_", "-"),
                startLabel: formatDateTime(locale, appointment.date, { timeStyle: "short" }),
                endLabel: formatDateTime(locale, endsAt, { timeStyle: "short" }),
                patientName: appointment.patient.fullName,
                durationLabel: formatAppointmentDuration(appointment.durationMinutes),
                statusLabel: t(statusLabels[appointment.status]),
              };
            })}
          />}
        </div>;
      })}
    </section>}
  </main>;
}
