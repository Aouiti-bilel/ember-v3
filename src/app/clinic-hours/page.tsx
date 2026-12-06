import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ClinicDayForms } from "./clinic-day-form";
import { getRequestLocale } from "@/i18n/server";
import { translate } from "@/i18n/messages";
import { requireAuthenticatedSession } from "@/lib/auth-server";

export const dynamic = "force-dynamic";

export default async function ClinicHoursPage() {
  await requireAuthenticatedSession();
  const locale = await getRequestLocale();
  const t = (text: string) => translate(locale, text);
  const [days, settings] = await Promise.all([
    prisma.clinicDaySchedule.findMany({ orderBy: { weekday: "asc" } }),
    prisma.clinicSettings.findUnique({ where: { id: "clinic" } }),
  ]);
  return <main className="patient-page"><header className="patient-page-header"><Link href="/calendar" className="patient-back"><span className="directional-arrow" aria-hidden="true">←</span>{t("Calendar")}</Link><span className="patient-eyebrow">{t("CLINIC SCHEDULE")}</span><h1>{t("Working hours")}</h1><p>{t("Configure open hours by weekday. One optional break can be set for each day.")}</p></header><ClinicDayForms days={days} appointmentDurationMinutes={settings?.appointmentDurationMinutes ?? 30} /></main>;
}
