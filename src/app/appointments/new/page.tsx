import Link from "next/link";
import { AppointmentType } from "@/generated/prisma/enums";
import { AppointmentForm } from "../appointment-form";
import { createAppointmentAction } from "../actions";
import { prisma } from "@/lib/prisma";
import { getRequestLocale } from "@/i18n/server";
import { translate } from "@/i18n/messages";
import { requireAuthenticatedSession } from "@/lib/auth-server";
import { getAppointmentSlots } from "@/lib/appointment-availability";
import { instantToLocalDateTime, localDateTimeToInstant } from "@/lib/appointment-domain";

export const dynamic = "force-dynamic";

export default async function NewAppointmentPage({ searchParams }: { searchParams: Promise<{ date?: string; time?: string }> }) {
  await requireAuthenticatedSession();
  const locale = await getRequestLocale();
  const t = (text: string) => translate(locale, text);
  const query = await searchParams;
  let dateKey = instantToLocalDateTime(new Date()).slice(0, 10);
  if (query.date) {
    try { localDateTimeToInstant(`${query.date}T00:00`); dateKey = query.date; } catch { /* use today's clinic date */ }
  }
  const [patients, openDays, availability, settings] = await Promise.all([
    prisma.patient.findMany({ where: { archivedAt: null }, orderBy: { fullName: "asc" }, select: { id: true, fullName: true } }),
    prisma.clinicDaySchedule.count({ where: { isOpen: true } }),
    getAppointmentSlots(dateKey),
    prisma.clinicSettings.findUnique({ where: { id: "clinic" } }),
  ]);
  const durationMinutes = settings?.appointmentDurationMinutes ?? 30;
  const selectedSlot = availability.slots.find((slot) => slot.dateTime === query.time && slot.status === "available");
  const initial = selectedSlot ? { patientId: "", dateTime: selectedSlot.dateTime, type: AppointmentType.CONSULTATION, notes: null } : undefined;
  return <main className="patient-page booking-page"><header className="patient-page-header"><Link href="/calendar" className="patient-back"><span className="directional-arrow" aria-hidden="true">←</span>{t("Calendar")}</Link><span className="patient-eyebrow">{t("Schedule")}</span><h1>{t("New appointment")}</h1><p>{t("Book an appointment for an active patient.")}</p></header><form id="appointment-date-filter" action="/appointments/new" className="calendar-date-filter"><label>{t("Choose date")}<input type="date" name="date" dir="ltr" defaultValue={dateKey} /></label><button className="button button-secondary" type="submit">{t("Show slots")}</button></form><section className="patient-form-card booking-form-card"><AppointmentForm action={createAppointmentAction} patients={patients} initial={initial} hoursConfigured={openDays > 0 || availability.slots.length > 0} hasAvailableSlots={availability.slots.some((slot) => slot.status === "available")} durationMinutes={durationMinutes} slots={availability.slots} now={new Date().toISOString()} /></section></main>;
}
