"use client";

import { useActionState } from "react";
import Link from "next/link";
import type { PatientActionState } from "./actions";
import { useLocale } from "@/i18n/locale-provider";
import { translate } from "@/i18n/messages";

type Action = (state: PatientActionState, formData: FormData) => Promise<PatientActionState>;

export function PatientForm({ action, initial }: { action: Action; initial?: { fullName: string; phone: string | null; email: string | null; address: string | null; dateOfBirth: string | null } }) {
  const [state, formAction, pending] = useActionState(action, {});
  const { locale } = useLocale();
  const t = (text: string) => translate(locale, text);
  const error = (field: string) => {
    const message = state.fieldErrors?.[field]?.[0];
    return message ? t(message) : undefined;
  };
  return <form action={formAction} className="patient-form">
    <label>{t("Full name")} <span aria-hidden="true">*</span><input name="fullName" dir="auto" required maxLength={160} defaultValue={state.values?.fullName ?? initial?.fullName} aria-invalid={Boolean(error("fullName"))} />{error("fullName") && <small className="form-error">{error("fullName")}</small>}</label>
    <div className="patient-form-grid">
      <label>{t("Phone")}<input name="phone" type="tel" dir="ltr" autoComplete="tel" defaultValue={state.values?.phone ?? initial?.phone ?? ""} aria-describedby="phone-help" />{error("phone") && <small className="form-error">{error("phone")}</small>}<small id="phone-help" className="form-hint">{t("Tunisia is the default region; international numbers are accepted.")}</small></label>
      <label>{t("Date of birth")}<input name="dateOfBirth" type="date" defaultValue={state.values?.dateOfBirth ?? initial?.dateOfBirth ?? ""} aria-invalid={Boolean(error("dateOfBirth"))} />{error("dateOfBirth") && <small className="form-error">{error("dateOfBirth")}</small>}</label>
    </div>
    <label>{t("Email")}<input name="email" type="email" dir="ltr" autoComplete="email" defaultValue={state.values?.email ?? initial?.email ?? ""} aria-invalid={Boolean(error("email"))} />{error("email") && <small className="form-error">{error("email")}</small>}</label>
    <label>{t("Address")}<textarea name="address" dir="auto" rows={3} maxLength={300} defaultValue={state.values?.address ?? initial?.address ?? ""} /></label>
    {state.error && <p className="form-error" role="alert">{t(state.error)}</p>}
    {state.duplicateCandidates ? <section className="duplicate-warning" role="alert" aria-label={t("Possible duplicate patients")}><strong>{t("Possible matches found")}</strong><p>{t("Review these records before continuing. Saving creates a separate record; nothing will be merged.")}</p><ul>{state.duplicateCandidates.map((candidate) => <li key={candidate.id}><Link href={`/patients/${candidate.id}`}>{candidate.fullName}</Link>{candidate.archived ? ` (${t("archived")})` : ""}</li>)}</ul><button className="button button-secondary" type="submit" name="confirmDuplicates" value="true" disabled={pending}>{initial ? t("Save separate patient record") : t("Create separate patient record")}</button></section> : <button className="button" type="submit" disabled={pending}>{pending ? t("Saving…") : initial ? t("Save changes") : t("Save patient")}</button>}
    <Link className="patient-cancel" href="/patients">{t("Cancel")}</Link>
  </form>;
}
