import Link from "next/link";
import { createPatientAction } from "../actions";
import { PatientForm } from "../patient-form";
import { getRequestLocale } from "@/i18n/server";
import { translate } from "@/i18n/messages";
import { requireAuthenticatedSession } from "@/lib/auth-server";

export default async function NewPatientPage() {
  await requireAuthenticatedSession();
  const locale = await getRequestLocale();
  const t = (text: string) => translate(locale, text);
  return <main className="patient-page"><header className="patient-page-header"><Link href="/patients" className="patient-back"><span className="directional-arrow" aria-hidden="true">←</span>{t("Patients")}</Link><span className="patient-eyebrow">{t("PATIENT RECORDS")}</span><h1>{t("Add patient")}</h1><p>{t("Only the patient's full name is required.")}</p></header><section className="patient-form-card"><PatientForm action={createPatientAction} /></section></main>;
}
