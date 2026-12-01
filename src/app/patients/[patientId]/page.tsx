import Link from "next/link";
import { notFound } from "next/navigation";
import { archivePatientAction } from "../actions";
import { prisma } from "@/lib/prisma";
import { formatDateOfBirth, formatDateTime, formatNumber } from "@/i18n/config";
import { getRequestLocale } from "@/i18n/server";
import { translate, translateEnum } from "@/i18n/messages";
import { requireAuthenticatedSession } from "@/lib/auth-server";

export default async function PatientDetailPage({ params, searchParams }: { params: Promise<{ patientId: string }>; searchParams: Promise<{ archive?: string; archived?: string }> }) {
  await requireAuthenticatedSession();
  const [{ patientId }, query] = await Promise.all([params, searchParams]);
  const locale = await getRequestLocale();
  const t = (text: string) => translate(locale, text);
  const patient = await prisma.patient.findUnique({ where: { id: patientId }, include: { appointments: { orderBy: { date: "desc" } } } });
  if (!patient) notFound();
  const archiveAction = archivePatientAction.bind(null, patient.id);
  return <main className="patient-page"><header className="patient-page-header"><Link href="/patients" className="patient-back"><span className="directional-arrow" aria-hidden="true">←</span>{t("Patients")}</Link><span className="patient-eyebrow">{t("PATIENT RECORD")}</span><h1 dir="auto">{patient.fullName}</h1><p>{patient.archivedAt ? t("Archived patient · history retained") : t("Patient details and appointment history")}</p></header>
    {query.archive === "blocked" && <p className="archive-notice" role="alert">{t("This patient has an active appointment. Complete, cancel, mark no-show, or record that the patient left before archiving.")}</p>}{query.archived === "1" && <p className="archive-notice" role="status">{t("Patient archived. Appointment history is preserved.")}</p>}
    <section className="patient-detail-card"><div className="patient-detail-top"><h2>{t("Details")}</h2>{!patient.archivedAt && <Link className="button button-secondary" href={`/patients/${patient.id}/edit`}>{t("Edit details")}</Link>}</div><dl className="patient-details"><div><dt>{t("Phone")}</dt><dd dir="ltr" className="bidi-value">{patient.phone || t("Not provided")}</dd></div><div><dt>{t("Email")}</dt><dd dir="ltr" className="bidi-value">{patient.email || t("Not provided")}</dd></div><div><dt>{t("Date of birth")}</dt><dd dir={patient.dateOfBirth ? "auto" : undefined} className={patient.dateOfBirth ? "bidi-isolate" : undefined}>{patient.dateOfBirth ? formatDateOfBirth(locale, patient.dateOfBirth) : t("Not provided")}</dd></div><div><dt>{t("Address")}</dt><dd dir="auto" className="user-entered-value">{patient.address || t("Not provided")}</dd></div><div><dt>{t("Created")}</dt><dd dir="auto" className="bidi-isolate">{formatDateTime(locale, patient.createdAt, { dateStyle: "medium" })}</dd></div></dl></section>
    <section className="patient-detail-card"><div className="patient-detail-top"><h2>{t("Appointment history")}</h2><span>{formatNumber(locale, patient.appointments.length)}</span></div>{patient.appointments.length === 0 ? <p className="patient-history-empty">{t("No appointment history yet.")}</p> : <ul className="patient-history">{patient.appointments.map((appointment) => <li key={appointment.id}><span><strong dir="auto" className="bidi-isolate">{formatDateTime(locale, appointment.date, { dateStyle: "medium", timeStyle: "short" })}</strong><small>{translateEnum(locale, appointment.type)} · {translateEnum(locale, appointment.source)}</small></span><span className="patient-status">{translateEnum(locale, appointment.status)}</span></li>)}</ul>}</section>
    {!patient.archivedAt && <form action={archiveAction} className="archive-form"><button className="button button-secondary" type="submit">{t("Archive patient")}</button><small>{t("Archiving is allowed after all appointments are terminal.")}</small></form>}
  </main>;
}
