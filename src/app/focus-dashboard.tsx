import { DashboardHero } from "./dashboard-hero";
import { DashboardMetrics } from "./dashboard-metrics";
import { NextConsultationCard, QuickActions, WaitingRoomSummary } from "./dashboard-side-panels";
import { TodayAppointments } from "./today-appointments";
import { VisitOverviewChart } from "./visit-overview-chart";
import { WeeklyAppointmentsChart } from "./weekly-appointments-chart";

/** The approved Focus dashboard composition; its data and clinic links remain reusable. */
export function FocusDashboard() {
  return (
    <main className="dashboard-shell">
      <div className="dashboard-meta"><span className="sample-pill"><span /> SAMPLE DATA</span></div>
      <DashboardHero />
      <DashboardMetrics />
      <div className="charts-grid">
        <WeeklyAppointmentsChart />
        <VisitOverviewChart />
      </div>
      <div className="content-grid">
        <TodayAppointments />
        <aside className="side-column" aria-label="Consultation and waiting room summary">
          <NextConsultationCard />
          <QuickActions />
          <WaitingRoomSummary />
        </aside>
      </div>
      <footer className="dashboard-footer"><IconDot /> Dashboard preview with illustrative clinic data</footer>
    </main>
  );
}

function IconDot() {
  return <span className="footer-heart" aria-hidden="true">✳</span>;
}
