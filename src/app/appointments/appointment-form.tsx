"use client";

import Link from "next/link";
import { useActionState } from "react";
import { AppointmentType } from "@/generated/prisma/enums";
import type { AppointmentActionState } from "./actions";
import { useLocale } from "@/i18n/locale-provider";
import { translate } from "@/i18n/messages";
import { formatAppointmentDuration, isPastClinicLocalDateTime } from "@/lib/appointment-domain";
import type { AppointmentSlot } from "@/lib/appointment-availability";

type PatientOption = { id: string; fullName: string };
type Action = (state: AppointmentActionState, formData: FormData) => Promise<AppointmentActionState>;

const types = [
  [AppointmentType.CONSULTATION, "Consultation"],
  [AppointmentType.FOLLOW_UP, "Follow-up"],
  [AppointmentType.CHECK_UP, "Check-up"],
] as const;

export function AppointmentForm({ action, patients, initial, hoursConfigured, hasAvailableSlots, durationMinutes, slots, now }: { action: Action; patients: PatientOption[]; initial?: { patientId: string; dateTime: string; type: string; notes: string | null }; hoursConfigured: boolean; hasAvailableSlots: boolean; durationMinutes: number; slots: AppointmentSlot[]; now: string }) {
  const [state, formAction, pending] = useActionState(action, {});
  const { locale } = useLocale();
  const t = (text: string) => translate(locale, text);
  const values = state.values;
  const errors = state.fieldErrors;
  const nowMs = new Date(now).getTime();
  return <form action={formAction} className="patient-form appointment-form">
    {!hoursConfigured && <p className="archive-notice" role="status">{t("Set clinic working hours before booking an appointment.")} <Link href="/clinic-hours">{t("Configure hours")}</Link></p>}
    <label>{t("Patient")} <span aria-hidden="true">*</span><select name="patientId" required defaultValue={values?.patientId ?? initial?.patientId ?? ""} aria-invalid={Boolean(errors?.patientId?.[0])}><option value="">{t("Choose a patient")}</option>{patients.map((patient) => <option key={patient.id} value={patient.id} dir="auto">{patient.fullName}</option>)}</select>{errors?.patientId?.[0] && <small className="form-error">{t(errors.patientId[0])}</small>}</label>
    <fieldset className="appointment-slot-list"><legend>{t("Available appointment times")} · {formatAppointmentDuration(durationMinutes)}</legend>{slots.length === 0 ? <p className="form-hint">{t("No slots are available for this date.")}</p> : slots.map((slot) => {
      const past = isPastClinicLocalDateTime(slot.dateTime, new Date(nowMs));
      const statusLabel = slot.status === "available" ? "Available" : slot.status === "booked" ? "Booked" : slot.status === "pending" ? "Pending confirmation" : "Unavailable";
      return <label key={slot.dateTime} className={`appointment-slot appointment-slot-${past ? "past" : slot.status}`}><input type="radio" name="dateTime" value={slot.dateTime} required disabled={past || slot.status !== "available"} defaultChecked={!past && (values?.dateTime ?? initial?.dateTime) === slot.dateTime} /><span className="appointment-slot-time">{slot.dateTime.slice(11)}</span><span className="appointment-slot-status">{t(past ? "Past time" : statusLabel)}</span></label>;
    })}{errors?.dateTime?.[0] && <small className="form-error">{t(errors.dateTime[0])}</small>}</fieldset>
    <label>{t("Type")}<select name="type" defaultValue={values?.type ?? initial?.type ?? AppointmentType.CONSULTATION}>{types.map(([value, label]) => <option value={value} key={value}>{t(label)}</option>)}</select></label>
    <label>{t("Appointment notes")}<textarea name="notes" dir="auto" rows={4} maxLength={2000} defaultValue={values?.notes ?? initial?.notes ?? ""} /></label>
    {state.error && <p className="form-error" role="alert">{t(state.error)}</p>}
    <button className="button" type="submit" disabled={pending || !hoursConfigured || !hasAvailableSlots}>{pending ? t("Saving…") : initial ? t("Save appointment") : t("Book appointment")}</button>
    <Link className="patient-cancel" href="/calendar">{t("Cancel")}</Link>
  </form>;
}
