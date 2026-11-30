"use client";

import { useState } from "react";
import { useActionState } from "react";
import Link from "next/link";
import { AppointmentType } from "@/generated/prisma/enums";
import type { WalkInState } from "./actions";
import { useLocale } from "@/i18n/locale-provider";
import { translate } from "@/i18n/messages";

type Action = (state: WalkInState, formData: FormData) => Promise<WalkInState>;

export function WalkInForm({ action, patients }: { action: Action; patients: { id: string; fullName: string }[] }) {
  const [state, formAction, pending] = useActionState(action, {});
  const { locale } = useLocale();
  const t = (text: string) => translate(locale, text);
  const [mode, setMode] = useState(state.values?.patientMode ?? "existing");
  const [type, setType] = useState(state.values?.type ?? AppointmentType.CONSULTATION);
  const [patientId, setPatientId] = useState(state.values?.patientId ?? "");
  const values = state.values;
  return <form action={formAction} className="walk-in-form" key={JSON.stringify(values ?? {})}>
    <fieldset className="patient-mode-options"><legend>{t("Patient")}</legend><label><input type="radio" name="patientMode" value="existing" checked={mode === "existing"} onChange={() => setMode("existing")} /> {t("Select a patient")}</label><label><input type="radio" name="patientMode" value="new" checked={mode === "new"} onChange={() => setMode("new")} /> {t("Register during arrival")}</label></fieldset>
    {mode === "existing" ? <label>{t("Patient")}<select name="patientId" required value={patientId} onChange={(event) => setPatientId(event.currentTarget.value)}><option value="">{t("Choose active patient")}</option>{patients.map((patient) => <option key={patient.id} value={patient.id} dir="auto">{patient.fullName}</option>)}</select></label> : <div className="walk-in-patient-fields"><label>{t("Full name")} <span aria-hidden="true">*</span><input name="fullName" dir="auto" required maxLength={160} defaultValue={values?.fullName ?? ""} autoComplete="name" /></label><div className="patient-form-grid"><label>{t("Phone")}<input name="phone" type="tel" dir="ltr" defaultValue={values?.phone ?? ""} autoComplete="tel" /></label><label>{t("Date of birth")}<input name="dateOfBirth" type="date" dir="ltr" defaultValue={values?.dateOfBirth ?? ""} /></label></div><label>{t("Email")}<input name="email" type="email" dir="ltr" defaultValue={values?.email ?? ""} /></label><label>{t("Address")}<textarea name="address" dir="auto" rows={2} maxLength={300} defaultValue={values?.address ?? ""} /></label></div>}
    <label>{t("Visit type")}<select name="type" value={type} onChange={(event) => setType(event.currentTarget.value)}><option value={AppointmentType.CONSULTATION}>{t("Consultation")}</option><option value={AppointmentType.FOLLOW_UP}>{t("Follow-up")}</option><option value={AppointmentType.CHECK_UP}>{t("Check-up")}</option><option value={AppointmentType.EMERGENCY}>{t("Emergency")}</option></select></label>
    {type === AppointmentType.EMERGENCY && <label className="priority-option"><input type="checkbox" name="queuePriority" defaultChecked={values?.queuePriority ?? false} /> {t("Prioritize in the waiting queue")}</label>}
    <label>{t("Appointment notes")}<textarea name="notes" dir="auto" rows={3} maxLength={2000} defaultValue={values?.notes ?? ""} /></label>
    {state.error && <p className="form-error" role="alert">{t(state.error)}</p>}
    {state.duplicateCandidates && <section className="duplicate-warning" role="alert" aria-label={t("Possible duplicate patients")}><strong>{t("Possible patient matches")}</strong><p>{t("Review these records. Confirming creates a separate patient; it will not merge records.")}</p><ul>{state.duplicateCandidates.map((candidate) => <li key={candidate.id}><Link href={`/patients/${candidate.id}`}>{candidate.fullName}{candidate.archived ? ` (${t("archived")})` : ""}</Link></li>)}</ul><button className="button button-secondary" type="submit" name="confirmDuplicates" value="true" disabled={pending}>{t("Register separately and add to Waiting Room")}</button></section>}
    {!state.duplicateCandidates && <button className="button" type="submit" disabled={pending}>{pending ? t("Recording arrival…") : t("Record arrival")}</button>}
  </form>;
}
