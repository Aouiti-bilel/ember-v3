import Link from "next/link";
import { AppointmentStatus, AppointmentType } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { createWalkInAction, setEmergencyPriorityAction } from "./actions";
import { WalkInForm } from "./walk-in-form";
import { formatDateTime, formatNumber } from "@/i18n/config";
import { getRequestLocale } from "@/i18n/server";
import { translate, translateEnum } from "@/i18n/messages";
import { requireAuthenticatedSession } from "@/lib/auth-server";

export const dynamic = "force-dynamic";

const statusNames: Record<AppointmentStatus, string> = {
  SCHEDULED: "Scheduled", CONFIRMED: "Confirmed", WAITING: "Waiting", IN_CONSULTATION: "In consultation",
  COMPLETED: "Completed", CANCELLED: "Cancelled", NO_SHOW: "No-show", LEFT: "Left",
};

export default async function WaitingRoomPage({ searchParams }: { searchParams: Promise<{ created?: string }> }) {
  await requireAuthenticatedSession();
  const query = await searchParams;
  const locale = await getRequestLocale();
  const t = (key: string) => translate(locale, key);
  const [queue, consultation, patients] = await Promise.all([
    prisma.appointment.findMany({ where: { status: AppointmentStatus.WAITING }, orderBy: [{ queuePriority: "desc" }, { arrivedAt: "asc" }, { id: "asc" }], include: { patient: { select: { id: true, fullName: true } } } }),
    prisma.appointment.findFirst({ where: { status: AppointmentStatus.IN_CONSULTATION }, include: { patient: { select: { id: true, fullName: true } } } }),
    prisma.patient.findMany({ where: { archivedAt: null }, orderBy: { fullName: "asc" }, select: { id: true, fullName: true } }),
  ]);
  return <main className="patient-page waiting-room-page"><header className="patient-page-header"><Link href="/dashboard" className="patient-back"><span className="directional-arrow" aria-hidden="true">←</span>{t("Dashboard")}</Link><span className="patient-eyebrow">{t("CLINIC WORKFLOW")}</span><h1>{t("Waiting Room")}</h1><p>{t("Arrivals are listed by emergency priority, then arrival time.")}</p></header>
    {query.created && <p className="archive-notice" role="status">{t("Arrival recorded and added to the Waiting Room.")}</p>}
    {consultation && <section className="current-consultation"><span className="patient-eyebrow">{t("In consultation")}</span><Link href={`/appointments/${consultation.id}`}><strong dir="auto">{consultation.patient.fullName}</strong><span>{translateEnum(locale, consultation.type)} · {t(statusNames[consultation.status])}</span>{t("Open consultation")} <span className="directional-arrow" aria-hidden="true">→</span></Link></section>}
    <div className="waiting-room-layout"><section className="waiting-queue-panel" aria-labelledby="queue-title"><div className="patient-detail-top"><div><span className="patient-eyebrow">{t("LIVE QUEUE")}</span><h2 id="queue-title">{t("Waiting patients")}</h2></div><span className="waiting-count" aria-label={`${formatNumber(locale, queue.length)} ${t("patients waiting")}`}>{formatNumber(locale, queue.length)}</span></div>
      {queue.length === 0 ? <div className="patient-empty"><h3>{t("No patients waiting")}</h3><p>{t("Scheduled check-ins and arrivals will appear here.")}</p></div> : <ol className="waiting-queue">{queue.map((appointment, index) => <li key={appointment.id} className={appointment.queuePriority ? "waiting-queue-priority" : ""}><div className="queue-number">{formatNumber(locale, index + 1)}</div><div className="queue-person"><Link href={`/appointments/${appointment.id}`}><strong dir="auto">{appointment.patient.fullName}</strong></Link><small>{translateEnum(locale, appointment.type)} · {appointment.source === "SCHEDULED" ? t("Scheduled check-in") : t("Walk-in")}</small></div><time className="bidi-isolate" dir="auto" lang={locale} dateTime={appointment.arrivedAt?.toISOString()}>{appointment.arrivedAt ? formatDateTime(locale, appointment.arrivedAt, { timeStyle: "short" }) : "—"}</time>{appointment.type === AppointmentType.EMERGENCY && <form action={setEmergencyPriorityAction.bind(null, appointment.id)}><input type="hidden" name="priority" value={appointment.queuePriority ? "false" : "true"} /><button className="priority-button" type="submit" aria-label={appointment.queuePriority ? `${t("Remove priority for")} ${appointment.patient.fullName}` : `${t("Prioritize")} ${appointment.patient.fullName}`}>{appointment.queuePriority ? t("Priority ↑") : t("Prioritize")}</button></form>}<Link className="queue-open-link" href={`/appointments/${appointment.id}`}>{t("Open")}</Link></li>)}</ol>}
    </section>
    <section className="walk-in-panel"><span className="patient-eyebrow">{t("ARRIVAL")}</span><h2>{t("Record a walk-in")}</h2><p>{t("Regular and emergency arrivals follow the same queue.")}</p><WalkInForm action={createWalkInAction} patients={patients} /></section></div>
  </main>;
}
