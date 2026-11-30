"use client";

import Link from "next/link";
import { useActionState } from "react";
import { AppointmentType } from "@/generated/prisma/enums";
import type { AppointmentActionState } from "./actions";

type PatientOption = { id: string; fullName: string };
type Action = (state: AppointmentActionState, formData: FormData) => Promise<AppointmentActionState>;

const types = [
  [AppointmentType.CONSULTATION, "Consultation"],
  [AppointmentType.FOLLOW_UP, "Follow-up"],
  [AppointmentType.CHECK_UP, "Check-up"],
] as const;

export function AppointmentForm({ action, patients, initial, hoursConfigured }: { action: Action; patients: PatientOption[]; initial?: { patientId: string; dateTime: string; type: string; notes: string | null }; hoursConfigured: boolean }) {
  const [state, formAction, pending] = useActionState(action, {});
  const values = state.values;
  const errors = state.fieldErrors;
  return <form action={formAction} className="patient-form">
    {!hoursConfigured && <p className="archive-notice" role="status">Set clinic working hours before booking an appointment. <Link href="/clinic-hours">Configure hours</Link></p>}
    <label>Patient <span aria-hidden="true">*</span><select name="patientId" required defaultValue={values?.patientId ?? initial?.patientId ?? ""} aria-invalid={Boolean(errors?.patientId?.[0])}><option value="">Choose a patient</option>{patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.fullName}</option>)}</select>{errors?.patientId?.[0] && <small className="form-error">{errors.patientId[0]}</small>}</label>
    <label>Appointment date and time <span aria-hidden="true">*</span><input name="dateTime" type="datetime-local" step={1800} required defaultValue={values?.dateTime ?? initial?.dateTime ?? ""} aria-invalid={Boolean(errors?.dateTime?.[0])} />{errors?.dateTime?.[0] && <small className="form-error">{errors.dateTime[0]}</small>}<small className="form-hint">Appointments are fixed at 30 minutes. Times use Africa/Tunis.</small></label>
    <label>Type<select name="type" defaultValue={values?.type ?? initial?.type ?? AppointmentType.CONSULTATION}>{types.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
    <label>Appointment notes<textarea name="notes" rows={4} maxLength={2000} defaultValue={values?.notes ?? initial?.notes ?? ""} /></label>
    {state.error && <p className="form-error" role="alert">{state.error}</p>}
    <button className="button" type="submit" disabled={pending || !hoursConfigured}>{pending ? "Saving…" : initial ? "Save appointment" : "Book appointment"}</button>
    <Link className="patient-cancel" href="/calendar">Cancel</Link>
  </form>;
}
