import Link from "next/link";
import { AppointmentStatus, AppointmentType } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { createWalkInAction, setEmergencyPriorityAction } from "./actions";
import { WalkInForm } from "./walk-in-form";

export const dynamic = "force-dynamic";

const statusNames: Record<AppointmentStatus, string> = {
  SCHEDULED: "Scheduled", CONFIRMED: "Confirmed", WAITING: "Waiting", IN_CONSULTATION: "In consultation",
  COMPLETED: "Completed", CANCELLED: "Cancelled", NO_SHOW: "No-show", LEFT: "Left",
};

export default async function WaitingRoomPage({ searchParams }: { searchParams: Promise<{ created?: string }> }) {
  const query = await searchParams;
  const [queue, consultation, patients] = await Promise.all([
    prisma.appointment.findMany({ where: { status: AppointmentStatus.WAITING }, orderBy: [{ queuePriority: "desc" }, { arrivedAt: "asc" }, { id: "asc" }], include: { patient: { select: { id: true, fullName: true } } } }),
    prisma.appointment.findFirst({ where: { status: AppointmentStatus.IN_CONSULTATION }, include: { patient: { select: { id: true, fullName: true } } } }),
    prisma.patient.findMany({ where: { archivedAt: null }, orderBy: { fullName: "asc" }, select: { id: true, fullName: true } }),
  ]);
  return <main className="patient-page waiting-room-page"><header className="patient-page-header"><Link href="/" className="patient-back">← Dashboard</Link><span className="patient-eyebrow">CLINIC WORKFLOW</span><h1>Waiting Room</h1><p>Arrivals are listed by emergency priority, then arrival time.</p></header>
    {query.created && <p className="archive-notice" role="status">Arrival recorded and added to the Waiting Room.</p>}
    {consultation && <section className="current-consultation"><span className="patient-eyebrow">IN CONSULTATION</span><Link href={`/appointments/${consultation.id}`}><strong>{consultation.patient.fullName}</strong><span>{consultation.type === AppointmentType.EMERGENCY ? "Emergency" : consultation.type.replaceAll("_", " ")} · {statusNames[consultation.status]}</span>Open consultation →</Link></section>}
    <div className="waiting-room-layout"><section className="waiting-queue-panel" aria-labelledby="queue-title"><div className="patient-detail-top"><div><span className="patient-eyebrow">LIVE QUEUE</span><h2 id="queue-title">Waiting patients</h2></div><span className="waiting-count" aria-label={`${queue.length} patients waiting`}>{queue.length}</span></div>
      {queue.length === 0 ? <div className="patient-empty"><h3>No patients waiting</h3><p>Scheduled check-ins and arrivals will appear here.</p></div> : <ol className="waiting-queue">{queue.map((appointment, index) => <li key={appointment.id} className={appointment.queuePriority ? "waiting-queue-priority" : ""}><div className="queue-number">{index + 1}</div><div className="queue-person"><Link href={`/appointments/${appointment.id}`}><strong>{appointment.patient.fullName}</strong></Link><small>{appointment.type === AppointmentType.EMERGENCY ? "Emergency" : appointment.type.replaceAll("_", " ")} · {appointment.source === "SCHEDULED" ? "Scheduled check-in" : "Walk-in"}</small></div><time dateTime={appointment.arrivedAt?.toISOString()}>{appointment.arrivedAt ? new Intl.DateTimeFormat("en-TN", { timeStyle: "short", timeZone: "Africa/Tunis" }).format(appointment.arrivedAt) : "—"}</time>{appointment.type === AppointmentType.EMERGENCY && <form action={setEmergencyPriorityAction.bind(null, appointment.id)}><input type="hidden" name="priority" value={appointment.queuePriority ? "false" : "true"} /><button className="priority-button" type="submit" aria-label={appointment.queuePriority ? `Remove priority for ${appointment.patient.fullName}` : `Prioritize ${appointment.patient.fullName}`}>{appointment.queuePriority ? "Priority ↑" : "Prioritize"}</button></form>}<Link className="queue-open-link" href={`/appointments/${appointment.id}`}>Open</Link></li>)}</ol>}
    </section>
    <section className="walk-in-panel"><span className="patient-eyebrow">ARRIVAL</span><h2>Record a walk-in</h2><p>Regular and emergency arrivals follow the same queue.</p><WalkInForm action={createWalkInAction} patients={patients} /></section></div>
  </main>;
}
