import Link from "next/link";
import { AppointmentStatus } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { formatAppointmentDuration, instantToLocalDateTime, localDateTimeToInstant } from "@/lib/appointment-domain";
import { formatDateTime, formatNumber } from "@/i18n/config";
import { getRequestLocale } from "@/i18n/server";
import { translate, translateEnum } from "@/i18n/messages";
import { requireAuthenticatedSession } from "@/lib/auth-server";

export const dynamic = "force-dynamic";

const statusOptions: AppointmentStatus[] = Object.values(AppointmentStatus);

function clinicDateKey(date: Date) {
  return instantToLocalDateTime(date).slice(0, 10);
}

function shiftDateKey(key: string, days: number) {
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

function safeDateKey(value: string | undefined, fallback: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return fallback;
  try {
    const normalized = localDateTimeToInstant(`${value}T00:00`);
    return clinicDateKey(normalized) === value ? value : fallback;
  } catch {
    return fallback;
  }
}

function queryHref(startDate: string, endDate: string, status: string, patientSearch: string) {
  const params = new URLSearchParams({ startDate, endDate });
  if (status) params.set("status", status);
  if (patientSearch) params.set("patientSearch", patientSearch);
  return `/appointments?${params.toString()}`;
}

export default async function AppointmentsPage({ searchParams }: { searchParams: Promise<{ startDate?: string; endDate?: string; status?: string; patientSearch?: string }> }) {
  await requireAuthenticatedSession();
  const query = await searchParams;
  const locale = await getRequestLocale();
  const t = (text: string) => translate(locale, text);
  const today = clinicDateKey(new Date());
  const startDate = safeDateKey(query.startDate, today);
  const endDateCandidate = safeDateKey(query.endDate, startDate);
  const endDate = endDateCandidate < startDate ? startDate : endDateCandidate;
  const start = localDateTimeToInstant(`${startDate}T00:00`);
  const endExclusive = localDateTimeToInstant(`${shiftDateKey(endDate, 1)}T00:00`);
  const status = statusOptions.includes(query.status as AppointmentStatus) ? query.status as AppointmentStatus : "";
  const patientSearch = (query.patientSearch ?? "").trim().slice(0, 120);
  const where = {
    date: { gte: start, lt: endExclusive },
    ...(status ? { status } : {}),
    ...(patientSearch ? { patient: { fullName: { contains: patientSearch, mode: "insensitive" as const } } } : {}),
  };
  const [appointments, counts] = await Promise.all([
    prisma.appointment.findMany({ where, orderBy: [{ date: "asc" }, { id: "asc" }], include: { patient: { select: { id: true, fullName: true } } } }),
    prisma.appointment.groupBy({ by: ["status"], where: { date: { gte: start, lt: endExclusive } }, _count: { _all: true } }),
  ]);
  const countByStatus = new Map(counts.map(({ status: appointmentStatus, _count }) => [appointmentStatus, _count._all]));
  const total = counts.reduce((sum, { _count }) => sum + _count._all, 0);
  const waiting = (countByStatus.get(AppointmentStatus.WAITING) ?? 0) + (countByStatus.get(AppointmentStatus.IN_CONSULTATION) ?? 0);
  const rangeLength = Math.max(1, Math.round((Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / 86_400_000) + 1);
  const previousStart = shiftDateKey(startDate, -rangeLength);
  const previousEnd = shiftDateKey(endDate, -rangeLength);
  const nextStart = shiftDateKey(startDate, rangeLength);
  const nextEnd = shiftDateKey(endDate, rangeLength);

  return <main className="patient-page appointments-page">
    <header className="patient-page-header"><span className="patient-eyebrow">{t("CLINIC WORKFLOW")}</span><h1>{t("Appointments")}</h1><p>{t("Manage appointments by date, status, and patient.")}</p></header>
    <div className="appointments-page-actions"><Link className="button" href="/appointments/new">{t("New appointment")}</Link><Link className="button button-secondary" href={`/calendar?view=day&date=${startDate}`}>{t("View calendar")}</Link></div>

    <section className="appointments-summary" aria-label={t("Appointment summary")}>
      <article><span>{t("Total")}</span><strong>{formatNumber(locale, total)}</strong></article>
      <article><span>{t("Awaiting confirmation")}</span><strong>{formatNumber(locale, countByStatus.get(AppointmentStatus.SCHEDULED) ?? 0)}</strong></article>
      <article><span>{t("Waiting / arrived")}</span><strong>{formatNumber(locale, waiting)}</strong></article>
      <article><span>{t("Completed")}</span><strong>{formatNumber(locale, countByStatus.get(AppointmentStatus.COMPLETED) ?? 0)}</strong></article>
    </section>

    <form action="/appointments" method="get" className="appointments-filters">
      <label>{t("From date")}<input type="date" name="startDate" dir="ltr" required defaultValue={startDate} /></label>
      <label>{t("To date")}<input type="date" name="endDate" dir="ltr" required defaultValue={endDate} /></label>
      <label>{t("Status")}<select name="status" defaultValue={status}><option value="">{t("All statuses")}</option>{statusOptions.map((value) => <option key={value} value={value}>{translateEnum(locale, value)}</option>)}</select></label>
      <label className="appointments-search">{t("Search patients")}<input type="search" name="patientSearch" maxLength={120} defaultValue={patientSearch} placeholder={t("Search name, phone or email")} /></label>
      <button className="button button-secondary" type="submit">{t("Apply filters")}</button>
    </form>

    <nav className="appointments-range-nav" aria-label={t("Date range navigation")}>
      <Link className="button button-secondary" href={queryHref(previousStart, previousEnd, status, patientSearch)} aria-label={t("Previous period")}>‹</Link>
      <Link className="appointments-today-link" href="/appointments">{t("Today")}</Link>
      <Link className="button button-secondary" href={queryHref(nextStart, nextEnd, status, patientSearch)} aria-label={t("Next period")}>›</Link>
      <span>{startDate === endDate ? formatDateTime(locale, start, { dateStyle: "full" }) : `${formatDateTime(locale, start, { dateStyle: "medium" })} – ${formatDateTime(locale, localDateTimeToInstant(`${endDate}T12:00`), { dateStyle: "medium" })}`}</span>
    </nav>

    <section className="appointments-management-list" aria-label={t("Appointment list")}>
      {appointments.length === 0 ? <div className="patient-empty"><h2>{t("No appointments match these filters")}</h2><p>{t("Try another search or adjust the date or status filters.")}</p></div> : <ol>
        {appointments.map((appointment) => {
          const canEdit = appointment.status === AppointmentStatus.SCHEDULED || appointment.status === AppointmentStatus.CONFIRMED;
          const localStart = formatDateTime(locale, appointment.date, { timeStyle: "short" });
          const localEnd = formatDateTime(locale, new Date(appointment.date.getTime() + appointment.durationMinutes * 60_000), { timeStyle: "short" });
          return <li className="appointments-management-row" key={appointment.id}>
            <div className="appointments-management-time"><time dateTime={appointment.date.toISOString()}>{localStart}</time><span>{localEnd} · {formatAppointmentDuration(appointment.durationMinutes)}</span></div>
            <div className="appointments-management-patient"><Link href={`/appointments/${appointment.id}`} dir="auto">{appointment.patient.fullName}</Link><span>{translateEnum(locale, appointment.type)}{appointment.source === "WALK_IN" ? ` · ${t("Walk-in")}` : ""}</span></div>
            <span className={`appointments-management-status appointment-status status-${appointment.status.toLowerCase().replaceAll("_", "-")}`}>{translateEnum(locale, appointment.status)}</span>
            <div className="appointments-management-actions"><Link className="button button-secondary" href={`/appointments/${appointment.id}`}>{t("Manage")}</Link>{canEdit && appointment.source !== "WALK_IN" && <Link className="appointments-edit-action" href={`/appointments/${appointment.id}/edit`}>{t("Edit")}</Link>}</div>
          </li>;
        })}
      </ol>}
    </section>
    <div className="appointments-footer-links"><Link href={`/calendar?view=day&date=${startDate}`}>{t("Open this date in Calendar")}</Link><Link href="/waiting-room">{t("Open waiting room")}</Link></div>
  </main>;
}
