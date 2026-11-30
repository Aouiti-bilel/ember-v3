import Link from "next/link";
import { notFound } from "next/navigation";
import { archivePatientAction } from "../actions";
import { prisma } from "@/lib/prisma";

export default async function PatientDetailPage({ params, searchParams }: { params: Promise<{ patientId: string }>; searchParams: Promise<{ archive?: string; archived?: string }> }) {
  const [{ patientId }, query] = await Promise.all([params, searchParams]);
  const patient = await prisma.patient.findUnique({ where: { id: patientId }, include: { appointments: { orderBy: { date: "desc" } } } });
  if (!patient) notFound();
  const archiveAction = archivePatientAction.bind(null, patient.id);
  return <main className="patient-page"><header className="patient-page-header"><Link href="/patients" className="patient-back">← Patients</Link><span className="patient-eyebrow">PATIENT RECORD</span><h1>{patient.fullName}</h1><p>{patient.archivedAt ? "Archived patient · history retained" : "Patient details and appointment history"}</p></header>
    {query.archive === "blocked" && <p className="archive-notice" role="alert">This patient has an active appointment. Complete, cancel, mark no-show, or record that the patient left before archiving.</p>}{query.archived === "1" && <p className="archive-notice" role="status">Patient archived. Appointment history is preserved.</p>}
    <section className="patient-detail-card"><div className="patient-detail-top"><h2>Details</h2>{!patient.archivedAt && <Link className="button button-secondary" href={`/patients/${patient.id}/edit`}>Edit details</Link>}</div><dl className="patient-details"><div><dt>Phone</dt><dd>{patient.phone || "Not provided"}</dd></div><div><dt>Email</dt><dd>{patient.email || "Not provided"}</dd></div><div><dt>Date of birth</dt><dd>{patient.dateOfBirth || "Not provided"}</dd></div><div><dt>Address</dt><dd>{patient.address || "Not provided"}</dd></div><div><dt>Created</dt><dd>{new Intl.DateTimeFormat("en-TN", { dateStyle: "medium", timeZone: "Africa/Tunis" }).format(patient.createdAt)}</dd></div></dl></section>
    <section className="patient-detail-card"><div className="patient-detail-top"><h2>Appointment history</h2><span>{patient.appointments.length}</span></div>{patient.appointments.length === 0 ? <p className="patient-history-empty">No appointment history yet.</p> : <ul className="patient-history">{patient.appointments.map((appointment) => <li key={appointment.id}><span><strong>{new Intl.DateTimeFormat("en-TN", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Tunis" }).format(appointment.date)}</strong><small>{appointment.type.replaceAll("_", " ")} · {appointment.source.replaceAll("_", " ")}</small></span><span className="patient-status">{appointment.status.replaceAll("_", " ")}</span></li>)}</ul>}</section>
    {!patient.archivedAt && <form action={archiveAction} className="archive-form"><button className="button button-secondary" type="submit">Archive patient</button><small>Archiving is allowed after all appointments are terminal.</small></form>}
  </main>;
}
