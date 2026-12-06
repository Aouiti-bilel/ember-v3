"use client";

import Link from "next/link";
import { useActionState } from "react";
import { AppointmentType } from "@/generated/prisma/enums";
import type { AppointmentActionState } from "./actions";
import { useLocale } from "@/i18n/locale-provider";
import { translate } from "@/i18n/messages";
import { formatAppointmentDuration } from "@/lib/appointment-domain";

type PatientOption = { id: string; fullName: string };
type Action = (state: AppointmentActionState, formData: FormData) => Promise<AppointmentActionState>;

const types = [
  [AppointmentType.CONSULTATION, "Consultation"],
  [AppointmentType.FOLLOW_UP, "Follow-up"],
  [AppointmentType.CHECK_UP, "Check-up"],
] as const;

export function AppointmentForm({ action, patients, initial, hoursConfigured, durationMinutes }: { action: Action; patients: PatientOption[]; initial?: { patientId: string; dateTime: string; type: string; notes: string | null }; hoursConfigured: boolean; durationMinutes: number }) {
  const [state, formAction, pending] = useActionState(action, {});
  const { locale } = useLocale();
  const t = (text: string) => translate(locale, text);
  const values = state.values;
  const errors = state.fieldErrors;
  return <form action={formAction} className="patient-form">
    {!hoursConfigured && <p className="archive-notice" role="status">{t("Set clinic working hours before booking an appointment.")} <Link href="/clinic-hours">{t("Configure hours")}</Link></p>}
    <label>{t("Patient")} <span aria-hidden="true">*</span><select name="patientId" required defaultValue={values?.patientId ?? initial?.patientId ?? ""} aria-invalid={Boolean(errors?.patientId?.[0])}><option value="">{t("Choose a patient")}</option>{patients.map((patient) => <option key={patient.id} value={patient.id} dir="auto">{patient.fullName}</option>)}</select>{errors?.patientId?.[0] && <small className="form-error">{t(errors.patientId[0])}</small>}</label>
    <label>{t("Appointment date and time")} <span aria-hidden="true">*</span><input name="dateTime" type="datetime-local" dir="ltr" step={300} required defaultValue={values?.dateTime ?? initial?.dateTime ?? ""} aria-invalid={Boolean(errors?.dateTime?.[0])} />{errors?.dateTime?.[0] && <small className="form-error">{t(errors.dateTime[0])}</small>}<small className="form-hint">{t("Duration")}: {formatAppointmentDuration(durationMinutes)}. {t("Times use Africa/Tunis.")}</small></label>
    <label>{t("Type")}<select name="type" defaultValue={values?.type ?? initial?.type ?? AppointmentType.CONSULTATION}>{types.map(([value, label]) => <option value={value} key={value}>{t(label)}</option>)}</select></label>
    <label>{t("Appointment notes")}<textarea name="notes" dir="auto" rows={4} maxLength={2000} defaultValue={values?.notes ?? initial?.notes ?? ""} /></label>
    {state.error && <p className="form-error" role="alert">{t(state.error)}</p>}
    <button className="button" type="submit" disabled={pending || !hoursConfigured}>{pending ? t("Saving…") : initial ? t("Save appointment") : t("Book appointment")}</button>
    <Link className="patient-cancel" href="/calendar">{t("Cancel")}</Link>
  </form>;
}
