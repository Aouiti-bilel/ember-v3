"use client";

import { useState } from "react";
import { useActionState } from "react";
import Link from "next/link";
import { AppointmentType } from "@/generated/prisma/enums";
import type { WalkInState } from "./actions";

type Action = (state: WalkInState, formData: FormData) => Promise<WalkInState>;

export function WalkInForm({ action, patients }: { action: Action; patients: { id: string; fullName: string }[] }) {
  const [state, formAction, pending] = useActionState(action, {});
  const [mode, setMode] = useState(state.values?.patientMode ?? "existing");
  const [type, setType] = useState(state.values?.type ?? AppointmentType.CONSULTATION);
  const [patientId, setPatientId] = useState(state.values?.patientId ?? "");
  const values = state.values;
  return <form action={formAction} className="walk-in-form" key={JSON.stringify(values ?? {})}>
    <fieldset className="patient-mode-options"><legend>Patient</legend><label><input type="radio" name="patientMode" value="existing" checked={mode === "existing"} onChange={() => setMode("existing")} /> Select a patient</label><label><input type="radio" name="patientMode" value="new" checked={mode === "new"} onChange={() => setMode("new")} /> Register during arrival</label></fieldset>
    {mode === "existing" ? <label>Patient<select name="patientId" required value={patientId} onChange={(event) => setPatientId(event.currentTarget.value)}><option value="">Choose active patient</option>{patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.fullName}</option>)}</select></label> : <div className="walk-in-patient-fields"><label>Full name <span aria-hidden="true">*</span><input name="fullName" required maxLength={160} defaultValue={values?.fullName ?? ""} autoComplete="name" /></label><div className="patient-form-grid"><label>Phone<input name="phone" type="tel" defaultValue={values?.phone ?? ""} autoComplete="tel" /></label><label>Date of birth<input name="dateOfBirth" type="date" defaultValue={values?.dateOfBirth ?? ""} /></label></div><label>Email<input name="email" type="email" defaultValue={values?.email ?? ""} /></label><label>Address<textarea name="address" rows={2} maxLength={300} defaultValue={values?.address ?? ""} /></label></div>}
    <label>Visit type<select name="type" value={type} onChange={(event) => setType(event.currentTarget.value)}><option value={AppointmentType.CONSULTATION}>Consultation</option><option value={AppointmentType.FOLLOW_UP}>Follow-up</option><option value={AppointmentType.CHECK_UP}>Check-up</option><option value={AppointmentType.EMERGENCY}>Emergency</option></select></label>
    {type === AppointmentType.EMERGENCY && <label className="priority-option"><input type="checkbox" name="queuePriority" defaultChecked={values?.queuePriority ?? false} /> Prioritize in the waiting queue</label>}
    <label>Appointment notes<textarea name="notes" rows={3} maxLength={2000} defaultValue={values?.notes ?? ""} /></label>
    {state.error && <p className="form-error" role="alert">{state.error}</p>}
    {state.duplicateCandidates && <section className="duplicate-warning" role="alert" aria-label="Possible duplicate patients"><strong>Possible patient matches</strong><p>Review these records. Confirming creates a separate patient; it will not merge records.</p><ul>{state.duplicateCandidates.map((candidate) => <li key={candidate.id}><Link href={`/patients/${candidate.id}`}>{candidate.fullName}{candidate.archived ? " (archived)" : ""}</Link></li>)}</ul><button className="button button-secondary" type="submit" name="confirmDuplicates" value="true" disabled={pending}>Register separately and add to Waiting Room</button></section>}
    {!state.duplicateCandidates && <button className="button" type="submit" disabled={pending}>{pending ? "Recording arrival…" : "Record arrival"}</button>}
  </form>;
}
