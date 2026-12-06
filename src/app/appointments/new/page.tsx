import Link from "next/link";
import { AppointmentForm } from "../appointment-form";
import { createAppointmentAction } from "../actions";
import { prisma } from "@/lib/prisma";
import { getRequestLocale } from "@/i18n/server";
import { translate } from "@/i18n/messages";
import { requireAuthenticatedSession } from "@/lib/auth-server";

export const dynamic = "force-dynamic";

export default async function NewAppointmentPage() {
  await requireAuthenticatedSession();
  const locale = await getRequestLocale();
  const t = (text: string) => translate(locale, text);
  const [patients, openDays, settings] = await Promise.all([
    prisma.patient.findMany({ where: { archivedAt: null }, orderBy: { fullName: "asc" }, select: { id: true, fullName: true } }),
    prisma.clinicDaySchedule.count({ where: { isOpen: true } }),
    prisma.clinicSettings.findUnique({ where: { id: "clinic" } }),
  ]);
  const durationMinutes = settings?.appointmentDurationMinutes ?? 30;
  return <main className="patient-page"><header className="patient-page-header"><Link href="/calendar" className="patient-back"><span className="directional-arrow" aria-hidden="true">←</span>{t("Calendar")}</Link><span className="patient-eyebrow">{t("Schedule")}</span><h1>{t("New appointment")}</h1><p>{t("Book an appointment for an active patient.")}</p></header><section className="patient-form-card"><AppointmentForm action={createAppointmentAction} patients={patients} hoursConfigured={openDays > 0} durationMinutes={durationMinutes} /></section></main>;
}
