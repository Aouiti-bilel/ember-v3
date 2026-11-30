import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { updatePatientAction } from "../../actions";
import { PatientForm } from "../../patient-form";

export default async function EditPatientPage({ params }: { params: Promise<{ patientId: string }> }) {
  const { patientId } = await params;
  const patient = await prisma.patient.findUnique({ where: { id: patientId } });
  if (!patient) notFound();
  return <main className="patient-page"><header className="patient-page-header"><Link href={`/patients/${patient.id}`} className="patient-back">← Patient record</Link><span className="patient-eyebrow">PATIENT RECORDS</span><h1>Edit patient</h1><p>Update contact and demographic details.</p></header><section className="patient-form-card"><PatientForm action={updatePatientAction.bind(null, patient.id)} initial={patient} /></section></main>;
}
