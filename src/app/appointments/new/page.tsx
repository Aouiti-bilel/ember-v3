import Link from "next/link";
import { AppointmentForm } from "../appointment-form";
import { createAppointmentAction } from "../actions";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function NewAppointmentPage() {
  const [patients, openDays] = await Promise.all([
    prisma.patient.findMany({ where: { archivedAt: null }, orderBy: { fullName: "asc" }, select: { id: true, fullName: true } }),
    prisma.clinicDaySchedule.count({ where: { isOpen: true } }),
  ]);
  return <main className="patient-page"><header className="patient-page-header"><Link href="/calendar" className="patient-back">← Calendar</Link><span className="patient-eyebrow">SCHEDULE</span><h1>New appointment</h1><p>Book a fixed 30-minute consultation for an active patient.</p></header><section className="patient-form-card"><AppointmentForm action={createAppointmentAction} patients={patients} hoursConfigured={openDays > 0} /></section></main>;
}
