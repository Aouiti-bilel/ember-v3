import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppointmentStatus, AppointmentSource, AppointmentType } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { instantToLocalDateTime } from "@/lib/appointment-domain";
import { AppointmentForm } from "../../appointment-form";
import { updateAppointmentAction } from "../../actions";

export default async function EditAppointmentPage({ params }: { params: Promise<{ appointmentId: string }> }) {
  const { appointmentId } = await params;
  const [appointment, patients, openDays] = await Promise.all([
    prisma.appointment.findUnique({ where: { id: appointmentId } }),
    prisma.patient.findMany({ where: { archivedAt: null }, orderBy: { fullName: "asc" }, select: { id: true, fullName: true } }),
    prisma.clinicDaySchedule.count({ where: { isOpen: true } }),
  ]);
  if (!appointment) notFound();
  if (appointment.source !== AppointmentSource.SCHEDULED || appointment.type === AppointmentType.EMERGENCY || (appointment.status !== AppointmentStatus.SCHEDULED && appointment.status !== AppointmentStatus.CONFIRMED)) redirect(`/appointments/${appointment.id}`);
  return <main className="patient-page"><header className="patient-page-header"><Link href={`/appointments/${appointment.id}`} className="patient-back">← Appointment</Link><span className="patient-eyebrow">SCHEDULE</span><h1>Edit appointment</h1><p>Update the booking time, patient, type, or notes.</p></header><section className="patient-form-card"><AppointmentForm action={updateAppointmentAction.bind(null, appointment.id)} patients={patients} initial={{ ...appointment, dateTime: instantToLocalDateTime(appointment.date) }} hoursConfigured={openDays > 0} /></section></main>;
}
