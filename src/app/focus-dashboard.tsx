import { DashboardHero } from "./dashboard-hero";
import { DashboardMetrics } from "./dashboard-metrics";
import { NextConsultationCard, QuickActions, WaitingRoomSummary } from "./dashboard-side-panels";
import { TodayAppointments } from "./today-appointments";
import { VisitOverviewChart } from "./visit-overview-chart";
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
      <div className="dashboard-meta" />
      <DashboardHero />
      <DashboardMetrics metrics={data.dashboardMetrics} />
      <div className="charts-grid">
        <WeeklyAppointmentsChart appointments={data.weeklyAppointments} />
        <VisitOverviewChart visits={data.visitOverview} />
      </div>
      <div className="content-grid">
        <TodayAppointments appointments={data.todayAppointments} />
        <aside className="side-column" aria-label={t("Consultation and waiting room summary")}>
          <NextConsultationCard appointment={data.nextConsultation} />
          <QuickActions />
          <WaitingRoomSummary patients={data.waitingPatients} />
        </aside>
      </div>
    </main>
  );
}
