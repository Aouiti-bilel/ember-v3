import { DashboardHero } from "./dashboard-hero";
import { DashboardMetrics } from "./dashboard-metrics";
import { NextConsultationCard, WaitingRoomSummary } from "./dashboard-side-panels";
import { TodayAppointments } from "./today-appointments";
import { WeeklyAppointmentsChart } from "./weekly-appointments-chart";
import { getRequestLocale } from "@/i18n/server";
import { translate } from "@/i18n/messages";
import { getDashboardData } from "@/lib/dashboard-data";

/** The approved Focus dashboard composition; its data and clinic links remain reusable. */
export async function FocusDashboard() {
  const locale = await getRequestLocale();
  const t = (text: string) => translate(locale, text);
  const data = await getDashboardData();
  return (
    <main className="dashboard-shell">
      <DashboardHero />
      <DashboardMetrics metrics={data.dashboardMetrics} />
      <div className="dashboard-feature-grid">
        <WeeklyAppointmentsChart appointments={data.weeklyAppointments} />
        <NextConsultationCard appointment={data.nextConsultation} />
      </div>
      <div className="dashboard-lower-grid">
        <TodayAppointments appointments={data.todayAppointments} />
        <aside className="side-column" aria-label={t("Consultation and waiting room summary")}>
          <WaitingRoomSummary patients={data.waitingPatients} />
        </aside>
      </div>
    </main>
  );
}
