import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getRequestLocale } from "@/i18n/server";
import { translate } from "@/i18n/messages";
import { formatNumber } from "@/i18n/config";
import { requireAuthenticatedSession } from "@/lib/auth-server";

export const dynamic = "force-dynamic";

export default async function PatientsPage() {
  await requireAuthenticatedSession();
  const locale = await getRequestLocale();
  const t = (text: string) => translate(locale, text);
  const patients = await prisma.patient.findMany({ orderBy: [{ archivedAt: "asc" }, { fullName: "asc" }], include: { _count: { select: { appointments: true } } } });
  return <main className="patient-page"><header className="patient-page-header"><Link href="/" className="patient-back"><span className="directional-arrow" aria-hidden="true">←</span>{t("Dashboard")}</Link><span className="patient-eyebrow">{t("PATIENT RECORDS")}</span><h1>{t("Patients")}</h1><p>{t("Patient details and appointment history.")}</p></header>
    <div className="patient-toolbar"><span>{formatNumber(locale, patients.length)} {t("patient records")}</span><Link className="button" href="/patients/new">{t("Add patient")}</Link></div>
    <section className="patient-table" aria-label={t("Patient records")}>{patients.length === 0 ? <div className="patient-empty"><h2>{t("No patients yet")}</h2><p>{t("Add a patient to begin maintaining appointment history.")}</p><Link className="button" href="/patients/new">{t("Add first patient")}</Link></div> : <ul>{patients.map((patient) => <li key={patient.id}><Link href={`/patients/${patient.id}`}><span><strong dir="auto">{patient.fullName}</strong><small dir="auto" className="user-entered-value">{patient.phone || patient.email || t("No contact details")}</small></span><span className="patient-row-meta">{formatNumber(locale, patient._count.appointments)} {t("appointments")}{patient.archivedAt ? ` · ${t("Archived")}` : ""}</span><span className="directional-arrow" aria-hidden="true">›</span></Link></li>)}</ul>}</section>
  </main>;
}
