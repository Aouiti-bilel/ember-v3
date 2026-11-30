import Link from "next/link";
import { createPatientAction } from "../actions";
import { PatientForm } from "../patient-form";

export default function NewPatientPage() {
  return <main className="patient-page"><header className="patient-page-header"><Link href="/patients" className="patient-back">← Patients</Link><span className="patient-eyebrow">PATIENT RECORDS</span><h1>Add patient</h1><p>Only the patient&apos;s full name is required.</p></header><section className="patient-form-card"><PatientForm action={createPatientAction} /></section></main>;
}
