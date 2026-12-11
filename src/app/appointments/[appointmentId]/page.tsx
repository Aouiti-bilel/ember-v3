import Link from "next/link";
import { notFound } from "next/navigation";
import { AppointmentStatus } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { changeAppointmentStatusAction } from "../actions";
import { formatDateTime } from "@/i18n/config";
import { getRequestLocale } from "@/i18n/server";
import { translate } from "@/i18n/messages";
import { requireAuthenticatedSession } from "@/lib/auth-server";
import { formatAppointmentDuration, instantToLocalDateTime } from "@/lib/appointment-domain";

const labels: Record<AppointmentStatus, string> = {
  SCHEDULED: "Pending confirmation", CONFIRMED: "Booked", WAITING: "Waiting", IN_CONSULTATION: "In consultation",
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
  await requireAuthenticatedSession();
  const [{ appointmentId }, query] = await Promise.all([params, searchParams]);
  const locale = await getRequestLocale();
  const appointment = await prisma.appointment.findUnique({ where: { id: appointmentId }, include: { patient: true } });
  if (!appointment) notFound();
  const statusAction = changeAppointmentStatusAction.bind(null, appointment.id);
  const localDate = formatDateTime(locale, appointment.date, { dateStyle: "full" });
  const localTime = formatDateTime(locale, appointment.date, { timeStyle: "short" });
  const t = (key: string) => translate(locale, key);
  const appointmentType = appointment.type === "FOLLOW_UP" ? "Follow-up" : appointment.type === "CHECK_UP" ? "Check-up" : appointment.type === "EMERGENCY" ? "Emergency" : "Consultation";
  return <main className="patient-page"><header className="patient-page-header"><Link href="/appointments" className="patient-back"><span className="directional-arrow" aria-hidden="true">←</span>{t("Appointments")}</Link><span className="patient-eyebrow">{t("Schedule")}</span><h1 dir="auto">{appointment.patient.fullName}</h1><p><bdi dir="auto" className="bidi-isolate">{localDate} · {localTime} · {formatAppointmentDuration(appointment.durationMinutes)}</bdi></p><Link href={`/calendar?view=day&date=${instantToLocalDateTime(appointment.date).slice(0, 10)}`}>{t("Open this date in Calendar")}</Link></header>
    {query.transition === "invalid" && <p className="archive-notice" role="alert">{t("That status change is not allowed.")}</p>}{query.transition === "unavailable" && <p className="archive-notice" role="alert">{t("That slot is no longer available. Refresh and choose another time.")}</p>}
    <section className="patient-detail-card"><div className="patient-detail-top"><h2>{t("Appointment details")}</h2><span className="patient-status">{t(labels[appointment.status])}</span></div><dl className="patient-details"><div><dt>{t("Type")}</dt><dd>{t(appointmentType)}</dd></div><div><dt>{t("Source")}</dt><dd>{appointment.source === "SCHEDULED" ? t("Scheduled") : t("Walk-in")}</dd></div><div><dt>{t("Arrival")}</dt><dd dir={appointment.arrivedAt ? "auto" : undefined} className={appointment.arrivedAt ? "bidi-isolate" : undefined}>{appointment.arrivedAt ? formatDateTime(locale, appointment.arrivedAt, { dateStyle: "medium", timeStyle: "short" }) : t("Not arrived")}</dd></div><div><dt>{t("Patient record")}</dt><dd><Link href={`/patients/${appointment.patientId}`} dir="auto">{appointment.patient.fullName}</Link></dd></div><div><dt>{t("Notes")}</dt><dd dir="auto" className="user-entered-value">{appointment.notes || t("No appointment notes")}</dd></div></dl></section>
    {(appointment.status === AppointmentStatus.SCHEDULED || appointment.status === AppointmentStatus.CONFIRMED) && <p className="appointment-edit-link"><Link className="button button-secondary" href={`/appointments/${appointment.id}/edit`}>{t("Edit appointment")}</Link></p>}
    {transitions[appointment.status].length > 0 && <section className="patient-detail-card"><h2>{t("Change status")}</h2><div className="appointment-transition-list">{transitions[appointment.status].map((status) => <form key={status} action={statusAction}><input type="hidden" name="status" value={status} /><button className="button button-secondary" type="submit">{t(labels[status])}</button></form>)}</div></section>}
  </main>;
}
