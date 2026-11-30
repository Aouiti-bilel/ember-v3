import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ClinicDayForms } from "./clinic-day-form";

export const dynamic = "force-dynamic";

export default async function ClinicHoursPage() {
  const days = await prisma.clinicDaySchedule.findMany({ orderBy: { weekday: "asc" } });
  return <main className="patient-page"><header className="patient-page-header"><Link href="/calendar" className="patient-back">← Calendar</Link><span className="patient-eyebrow">CLINIC SCHEDULE</span><h1>Working hours</h1><p>Configure open hours by weekday. One optional break can be set for each day.</p></header><ClinicDayForms days={days} /></main>;
}
