import Link from "next/link";
import { archivePatientAction } from "./actions";
import { PatientDirectoryControls } from "./patient-directory-controls";
import { prisma } from "@/lib/prisma";
import { formatDateTime, formatNumber } from "@/i18n/config";
import { getRequestLocale } from "@/i18n/server";
import { translate } from "@/i18n/messages";
import { requireAuthenticatedSession } from "@/lib/auth-server";
import { getPatientPagination, normalizePatientPage, normalizePatientPageSize, type PatientStatusFilter } from "@/lib/patient-directory";
import { buildPatientWhere } from "@/lib/patient-directory-query";
import { instantToLocalDateTime, localDateTimeToInstant } from "@/lib/appointment-domain";

export const dynamic = "force-dynamic";

type PageParams = { q?: string; status?: string; page?: string; pageSize?: string };
const statusFilter = (value: string | undefined): PatientStatusFilter => value === "active" || value === "archived" ? value : "all";
const metricIcons = {
  patients: <><circle cx="9" cy="8" r="3" /><path d="M3.5 19a5.5 5.5 0 0 1 11 0M16 5.5a3 3 0 0 1 0 5.8M17 14a5 5 0 0 1 3.5 4.5" /></>,
  active: <><circle cx="10" cy="8" r="3.3" /><path d="M3.5 19a6.5 6.5 0 0 1 13 0M17 11l2 2 3-3" /></>,
  new: <><path d="M12 5v14M5 12h14" /></>,
  archived: <><path d="M4 7h16v13H4zM3 4h18v3H3zM9 11h6" /></>,
};

function PatientMetric({ icon, label, value }: { icon: keyof typeof metricIcons; label: string; value: string }) {
  return <article className={`patient-metric patient-metric-${icon}`}><span className="patient-metric-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{metricIcons[icon]}</svg></span><span className="patient-metric-label">{label}</span><strong>{value}</strong></article>;
}

function patientInitials(fullName: string) {
  const names = fullName.trim().split(/\s+/u).filter(Boolean);
  const characters = names.length > 1 ? [names[0], names.at(-1)!].map((name) => Array.from(name)[0]) : Array.from(names[0] ?? "").slice(0, 2);
  return characters.join("").toLocaleUpperCase();
}
function nextMonthStart(key: string) {
  const [year, month] = key.split("-").map(Number);
  const date = new Date(Date.UTC(year, month, 1));
  return `${date.toISOString().slice(0, 10)}T00:00`;
}

export default async function PatientsPage({ searchParams }: { searchParams: Promise<PageParams> }) {
  await requireAuthenticatedSession();
  const [queryParams, locale] = await Promise.all([searchParams, getRequestLocale()]);
  const t = (text: string) => translate(locale, text);
  const query = (queryParams.q ?? "").trim().slice(0, 120);
  const status = statusFilter(queryParams.status);
  const pageSize = normalizePatientPageSize(queryParams.pageSize);
  const requestedPage = normalizePatientPage(queryParams.page);
  const where = buildPatientWhere(query, status);
  const now = new Date();
  const todayKey = instantToLocalDateTime(now).slice(0, 10);
  const [matchingCount, totalPatients, activePatients, archivedPatients, newThisMonth, requestedPatients] = await Promise.all([
    prisma.patient.count({ where }),
    prisma.patient.count(),
    prisma.patient.count({ where: { archivedAt: null } }),
    prisma.patient.count({ where: { archivedAt: { not: null } } }),
    prisma.patient.count({ where: { createdAt: { gte: localDateTimeToInstant(`${todayKey.slice(0, 7)}-01T00:00`), lt: localDateTimeToInstant(nextMonthStart(todayKey.slice(0, 7))) } } }),
    prisma.patient.findMany({
      where,
      orderBy: [{ archivedAt: "asc" }, { normalizedFullName: "asc" }, { id: "asc" }],
      skip: (requestedPage - 1) * pageSize,
      take: pageSize,
      select: {
        id: true, fullName: true, phone: true, email: true, archivedAt: true, createdAt: true,
        _count: { select: { appointments: true } },
        appointments: { where: { date: { lte: now } }, orderBy: { date: "desc" }, take: 1, select: { date: true } },
      },
    }),
  ]);
  const pagination = getPatientPagination(requestedPage, pageSize, matchingCount);
  const patients = pagination.skip === (requestedPage - 1) * pageSize ? requestedPatients : await prisma.patient.findMany({
    where,
    orderBy: [{ archivedAt: "asc" }, { normalizedFullName: "asc" }, { id: "asc" }],
    skip: pagination.skip,
    take: pageSize,
    select: {
      id: true, fullName: true, phone: true, email: true, archivedAt: true, createdAt: true,
      _count: { select: { appointments: true } },
      appointments: { where: { date: { lte: now } }, orderBy: { date: "desc" }, take: 1, select: { date: true } },
    },
  });
  const firstResult = matchingCount === 0 ? 0 : pagination.skip + 1;
  const lastResult = Math.min(pagination.skip + pageSize, matchingCount);
  const pageTokens: (number | "ellipsis-start" | "ellipsis-end")[] = [];
  if (pagination.pageCount <= 7) for (let page = 1; page <= pagination.pageCount; page++) pageTokens.push(page);
  else {
    pageTokens.push(1);
    const start = Math.max(2, pagination.page - 1);
    const end = Math.min(pagination.pageCount - 1, pagination.page + 1);
    if (start > 2) pageTokens.push("ellipsis-start");
    for (let page = start; page <= end; page++) pageTokens.push(page);
    if (end < pagination.pageCount - 1) pageTokens.push("ellipsis-end");
    pageTokens.push(pagination.pageCount);
  }
  const formatCount = (value: number) => formatNumber(locale, value);

  return <main className="patient-page patients-directory-page">
    <header className="patient-directory-header"><div><Link href="/dashboard" className="patient-back"><span className="directional-arrow" aria-hidden="true">←</span>{t("Dashboard")}</Link><span className="patient-eyebrow">{t("PATIENT RECORDS")}</span><h1>{t("Patients")}</h1><p>{t("Manage and find patient records across your clinic.")}</p></div><Link className="button" href="/patients/new"><span aria-hidden="true">＋</span>{t("Add patient")}</Link></header>
    <section className="patient-metrics" aria-label={t("Patient statistics")}>
      <PatientMetric icon="patients" label={t("Total patients")} value={formatCount(totalPatients)} />
      <PatientMetric icon="active" label={t("Active patients")} value={formatCount(activePatients)} />
      <PatientMetric icon="new" label={t("New this month")} value={formatCount(newThisMonth)} />
      <PatientMetric icon="archived" label={t("Archived patients")} value={formatCount(archivedPatients)} />
    </section>
    <section className="patient-directory" aria-label={t("Patient records")}>
      <PatientDirectoryControls key={`${query}:${status}:${pageSize}`} query={query} status={status} pageSize={pageSize} />
      <div className="patient-directory-summary"><span>{t("Showing")} <strong>{formatCount(firstResult)}–{formatCount(lastResult)}</strong> {t("of")} <strong>{formatCount(matchingCount)}</strong> {t("patient records")}</span><span>{t("Page")} {formatCount(pagination.page)} {t("of")} {formatCount(pagination.pageCount)}</span></div>
      {patients.length === 0 ? <div className="patient-directory-empty" role="status"><span className="patient-empty-mark" aria-hidden="true">⌕</span><h2>{matchingCount === 0 && !query && status === "all" ? t("No patients yet") : t("No patients match these filters")}</h2><p>{matchingCount === 0 && !query && status === "all" ? t("Add a patient to begin maintaining appointment history.") : t("Try another search or change the status filter.")}</p>{matchingCount === 0 && !query && status === "all" && <Link className="button" href="/patients/new">{t("Add first patient")}</Link>}</div> : <>
        <div className="patient-directory-table-wrap"><table className="patient-directory-table"><thead><tr><th scope="col">{t("Patient")}</th><th scope="col">{t("Phone")}</th><th scope="col">{t("Email")}</th><th scope="col">{t("Date added")}</th><th scope="col">{t("Last appointment")}</th><th scope="col">{t("Status")}</th><th scope="col"><span className="sr-only">{t("Actions")}</span></th></tr></thead><tbody>
          {patients.map((patient) => <tr key={patient.id}>
            <td><Link className="patient-name-cell" href={`/patients/${patient.id}`}><span className="patient-avatar" aria-hidden="true">{patientInitials(patient.fullName)}</span><span><strong dir="auto">{patient.fullName}</strong><small>{formatCount(patient._count.appointments)} {t("appointments")}</small></span></Link></td>
            <td>{patient.phone ? <bdi dir="ltr" className="patient-contact-value">{patient.phone}</bdi> : <span className="patient-muted">—</span>}</td>
            <td>{patient.email ? <bdi dir="ltr" className="patient-contact-value">{patient.email}</bdi> : <span className="patient-muted">—</span>}</td>
            <td><time dateTime={patient.createdAt.toISOString()} dir="auto" className="bidi-isolate">{formatDateTime(locale, patient.createdAt, { dateStyle: "medium" })}</time></td>
            <td>{patient.appointments[0] ? <time dateTime={patient.appointments[0].date.toISOString()} dir="auto" className="bidi-isolate">{formatDateTime(locale, patient.appointments[0].date, { dateStyle: "medium" })}</time> : <span className="patient-muted">—</span>}</td>
            <td><span className={`patient-directory-status ${patient.archivedAt ? "is-archived" : "is-active"}`}><span aria-hidden="true" />{patient.archivedAt ? t("Archived") : t("Active")}</span></td>
            <td><div className="patient-directory-actions"><Link href={`/patients/${patient.id}`} aria-label={`${t("View")} ${patient.fullName}`}>{t("View")}</Link>{!patient.archivedAt && <><Link href={`/patients/${patient.id}/edit`} aria-label={`${t("Edit")} ${patient.fullName}`}>{t("Edit")}</Link><form action={archivePatientAction.bind(null, patient.id)}><button type="submit" aria-label={`${t("Archive patient")} ${patient.fullName}`}>{t("Archive")}</button></form></>}</div></td>
          </tr>)}
        </tbody></table></div>
        <ul className="patient-directory-cards">{patients.map((patient) => <li key={patient.id} className="patient-directory-card">
          <div className="patient-card-heading"><Link className="patient-name-cell" href={`/patients/${patient.id}`}><span className="patient-avatar" aria-hidden="true">{patientInitials(patient.fullName)}</span><span><strong dir="auto">{patient.fullName}</strong><small>{formatCount(patient._count.appointments)} {t("appointments")}</small></span></Link><span className={`patient-directory-status ${patient.archivedAt ? "is-archived" : "is-active"}`}><span aria-hidden="true" />{patient.archivedAt ? t("Archived") : t("Active")}</span></div>
          <dl className="patient-card-details"><div><dt>{t("Phone")}</dt><dd>{patient.phone ? <bdi dir="ltr">{patient.phone}</bdi> : "—"}</dd></div><div><dt>{t("Email")}</dt><dd>{patient.email ? <bdi dir="ltr">{patient.email}</bdi> : "—"}</dd></div><div><dt>{t("Date added")}</dt><dd>{formatDateTime(locale, patient.createdAt, { dateStyle: "medium" })}</dd></div><div><dt>{t("Last appointment")}</dt><dd>{patient.appointments[0] ? formatDateTime(locale, patient.appointments[0].date, { dateStyle: "medium" }) : "—"}</dd></div></dl>
          <div className="patient-directory-actions"><Link href={`/patients/${patient.id}`}>{t("View")}</Link>{!patient.archivedAt && <><Link href={`/patients/${patient.id}/edit`}>{t("Edit")}</Link><form action={archivePatientAction.bind(null, patient.id)}><button type="submit">{t("Archive")}</button></form></>}</div>
        </li>)}</ul>
        <nav className="patient-pagination" aria-label={t("Patient list pages")}>
          <Link className="patient-page-step" aria-disabled={pagination.page === 1} tabIndex={pagination.page === 1 ? -1 : undefined} href={`/patients?${new URLSearchParams({ ...(query ? { q: query } : {}), ...(status !== "all" ? { status } : {}), ...(pageSize !== 20 ? { pageSize: String(pageSize) } : {}), page: String(Math.max(1, pagination.page - 1)) })}`}><span className="patient-page-arrow" aria-hidden="true">←</span><span>{t("Previous")}</span></Link>
          <div className="patient-page-numbers">{pageTokens.map((token) => typeof token === "number" ? <Link key={token} aria-current={pagination.page === token ? "page" : undefined} href={`/patients?${new URLSearchParams({ ...(query ? { q: query } : {}), ...(status !== "all" ? { status } : {}), ...(pageSize !== 20 ? { pageSize: String(pageSize) } : {}), page: String(token) })}`}>{formatCount(token)}</Link> : <span key={token} aria-hidden="true">…</span>)}</div>
          <Link className="patient-page-step" aria-disabled={pagination.page === pagination.pageCount} tabIndex={pagination.page === pagination.pageCount ? -1 : undefined} href={`/patients?${new URLSearchParams({ ...(query ? { q: query } : {}), ...(status !== "all" ? { status } : {}), ...(pageSize !== 20 ? { pageSize: String(pageSize) } : {}), page: String(Math.min(pagination.pageCount, pagination.page + 1)) })}`}><span>{t("Next")}</span><span className="patient-page-arrow" aria-hidden="true">→</span></Link>
        </nav>
      </>}
    </section>
  </main>;
}
