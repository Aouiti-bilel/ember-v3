import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppointmentStatus, AppointmentSource, AppointmentType } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { instantToLocalDateTime, localDateTimeToInstant } from "@/lib/appointment-domain";
import { AppointmentForm } from "../../appointment-form";
import { updateAppointmentAction } from "../../actions";
import { getRequestLocale } from "@/i18n/server";
import { translate } from "@/i18n/messages";
import { requireAuthenticatedSession } from "@/lib/auth-server";
import { getAppointmentSlots } from "@/lib/appointment-availability";

export default async function EditAppointmentPage({ params, searchParams }: { params: Promise<{ appointmentId: string }>; searchParams: Promise<{ date?: string }> }) {
  await requireAuthenticatedSession();
  const { appointmentId } = await params;
  const locale = await getRequestLocale();
  const t = (text: string) => translate(locale, text);
  const [appointment, patients, openDays] = await Promise.all([
    prisma.appointment.findUnique({ where: { id: appointmentId } }),
    prisma.patient.findMany({ where: { archivedAt: null }, orderBy: { fullName: "asc" }, select: { id: true, fullName: true } }),
    prisma.clinicDaySchedule.count({ where: { isOpen: true } }),
  ]);
  if (!appointment) notFound();
  if (appointment.source !== AppointmentSource.SCHEDULED || appointment.type === AppointmentType.EMERGENCY || (appointment.status !== AppointmentStatus.SCHEDULED && appointment.status !== AppointmentStatus.CONFIRMED)) redirect(`/appointments/${appointment.id}`);
  const query = await searchParams;
  const currentDate = instantToLocalDateTime(appointment.date).slice(0, 10);
  let dateKey = currentDate;
  if (query.date) {
    try { localDateTimeToInstant(`${query.date}T00:00`); dateKey = query.date; } catch { /* use the current appointment date */ }
  }
  const availability = await getAppointmentSlots(dateKey, prisma, appointment.id, appointment.durationMinutes);
  return <main className="patient-page booking-page"><header className="patient-page-header"><Link href={`/appointments/${appointment.id}`} className="patient-back"><span className="directional-arrow" aria-hidden="true">←</span>{t("Appointment")}</Link><span className="patient-eyebrow">{t("Schedule")}</span><h1>{t("Edit appointment")}</h1><p>{t("Update the booking time, patient, type, or notes.")}</p></header><form id="appointment-date-filter" action={`/appointments/${appointment.id}/edit`} className="calendar-date-filter"><label>{t("Choose date")}<input type="date" name="date" dir="ltr" defaultValue={dateKey} /></label><button className="button button-secondary" type="submit">{t("Show slots")}</button></form><section className="patient-form-card booking-form-card"><AppointmentForm action={updateAppointmentAction.bind(null, appointment.id)} patients={patients} initial={{ ...appointment, dateTime: instantToLocalDateTime(appointment.date) }} hoursConfigured={openDays > 0 || availability.slots.length > 0} hasAvailableSlots={availability.slots.some((slot) => slot.status === "available")} durationMinutes={appointment.durationMinutes} slots={availability.slots} now={new Date().toISOString()} /></section></main>;
}
