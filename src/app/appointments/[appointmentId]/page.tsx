import Link from "next/link";
import { notFound } from "next/navigation";
import { AppointmentStatus } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { changeAppointmentStatusAction } from "../actions";

const labels: Record<AppointmentStatus, string> = {
  SCHEDULED: "Scheduled", CONFIRMED: "Confirmed", WAITING: "Waiting", IN_CONSULTATION: "In consultation",
  COMPLETED: "Completed", CANCELLED: "Cancelled", NO_SHOW: "No-show", LEFT: "Left before consultation",
};

const transitions: Record<AppointmentStatus, AppointmentStatus[]> = {
  SCHEDULED: [AppointmentStatus.CONFIRMED, AppointmentStatus.WAITING, AppointmentStatus.CANCELLED, AppointmentStatus.NO_SHOW],
  CONFIRMED: [AppointmentStatus.WAITING, AppointmentStatus.CANCELLED, AppointmentStatus.NO_SHOW],
  WAITING: [AppointmentStatus.IN_CONSULTATION, AppointmentStatus.CANCELLED, AppointmentStatus.LEFT],
  IN_CONSULTATION: [AppointmentStatus.COMPLETED, AppointmentStatus.LEFT],
  COMPLETED: [], CANCELLED: [], NO_SHOW: [], LEFT: [],
};

export default async function AppointmentDetailPage({ params, searchParams }: { params: Promise<{ appointmentId: string }>; searchParams: Promise<{ transition?: string }> }) {
  const [{ appointmentId }, query] = await Promise.all([params, searchParams]);
  const appointment = await prisma.appointment.findUnique({ where: { id: appointmentId }, include: { patient: true } });
  if (!appointment) notFound();
  const statusAction = changeAppointmentStatusAction.bind(null, appointment.id);
  const localDate = new Intl.DateTimeFormat("en-TN", { dateStyle: "full", timeZone: "Africa/Tunis" }).format(appointment.date);
  const localTime = new Intl.DateTimeFormat("en-TN", { timeStyle: "short", timeZone: "Africa/Tunis" }).format(appointment.date);
  return <main className="patient-page"><header className="patient-page-header"><Link href="/calendar" className="patient-back">← Calendar</Link><span className="patient-eyebrow">APPOINTMENT</span><h1>{appointment.patient.fullName}</h1><p>{localDate} · {localTime} · 30 minutes</p></header>
    {query.transition === "invalid" && <p className="archive-notice" role="alert">That status change is not allowed.</p>}
    <section className="patient-detail-card"><div className="patient-detail-top"><h2>Appointment details</h2><span className="patient-status">{labels[appointment.status]}</span></div><dl className="patient-details"><div><dt>Type</dt><dd>{appointment.type.replaceAll("_", " ")}</dd></div><div><dt>Source</dt><dd>{appointment.source.replaceAll("_", " ")}</dd></div><div><dt>Arrival</dt><dd>{appointment.arrivedAt ? new Intl.DateTimeFormat("en-TN", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Tunis" }).format(appointment.arrivedAt) : "Not arrived"}</dd></div><div><dt>Patient record</dt><dd><Link href={`/patients/${appointment.patientId}`}>{appointment.patient.fullName}</Link></dd></div><div><dt>Notes</dt><dd>{appointment.notes || "No appointment notes"}</dd></div></dl></section>
    {(appointment.status === AppointmentStatus.SCHEDULED || appointment.status === AppointmentStatus.CONFIRMED) && <p className="appointment-edit-link"><Link className="button button-secondary" href={`/appointments/${appointment.id}/edit`}>Edit appointment</Link></p>}
    {transitions[appointment.status].length > 0 && <section className="patient-detail-card"><h2>Change status</h2><div className="appointment-transition-list">{transitions[appointment.status].map((status) => <form key={status} action={statusAction}><input type="hidden" name="status" value={status} /><button className="button button-secondary" type="submit">{labels[status]}</button></form>)}</div></section>}
  </main>;
}
