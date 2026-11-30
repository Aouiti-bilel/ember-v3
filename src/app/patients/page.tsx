import Link from "next/link";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function PatientsPage() {
  const patients = await prisma.patient.findMany({ orderBy: [{ archivedAt: "asc" }, { fullName: "asc" }], include: { _count: { select: { appointments: true } } } });
  return <main className="patient-page"><header className="patient-page-header"><Link href="/" className="patient-back">← Dashboard</Link><span className="patient-eyebrow">PATIENT RECORDS</span><h1>Patients</h1><p>Patient details and appointment history.</p></header>
    <div className="patient-toolbar"><span>{patients.length} patient records</span><Link className="button" href="/patients/new">Add patient</Link></div>
    <section className="patient-table" aria-label="Patient records">{patients.length === 0 ? <div className="patient-empty"><h2>No patients yet</h2><p>Add a patient to begin maintaining appointment history.</p><Link className="button" href="/patients/new">Add first patient</Link></div> : <ul>{patients.map((patient) => <li key={patient.id}><Link href={`/patients/${patient.id}`}><span><strong>{patient.fullName}</strong><small>{patient.phone || patient.email || "No contact details"}</small></span><span className="patient-row-meta">{patient._count.appointments} appointments{patient.archivedAt ? " · Archived" : ""}</span><span aria-hidden="true">›</span></Link></li>)}</ul>}</section>
  </main>;
}
