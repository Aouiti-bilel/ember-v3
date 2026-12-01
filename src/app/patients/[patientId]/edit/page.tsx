import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { updatePatientAction } from "../../actions";
import { PatientForm } from "../../patient-form";
import { getRequestLocale } from "@/i18n/server";
import { translate } from "@/i18n/messages";
import { requireAuthenticatedSession } from "@/lib/auth-server";

export default async function EditPatientPage({ params }: { params: Promise<{ patientId: string }> }) {
  await requireAuthenticatedSession();
  const { patientId } = await params;
  const locale = await getRequestLocale();
  const t = (text: string) => translate(locale, text);
  const patient = await prisma.patient.findUnique({ where: { id: patientId } });
  if (!patient) notFound();
  return <main className="patient-page"><header className="patient-page-header"><Link href={`/patients/${patient.id}`} className="patient-back"><span className="directional-arrow" aria-hidden="true">←</span>{t("Patient record")}</Link><span className="patient-eyebrow">{t("PATIENT RECORDS")}</span><h1>{t("Edit patient")}</h1><p>{t("Update contact and demographic details.")}</p></header><section className="patient-form-card"><PatientForm action={updatePatientAction.bind(null, patient.id)} initial={patient} /></section></main>;
}
