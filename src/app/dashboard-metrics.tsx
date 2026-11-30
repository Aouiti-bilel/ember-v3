import { dashboardMetrics } from "@/lib/dashboard-data";
import { Icon } from "./dashboard-icon";

export function DashboardMetrics() {
  return (
    <section className="metrics-grid" aria-label="Today's clinic summary">
      {dashboardMetrics.map((metric, index) => (
        <article className={`metric-card metric-${metric.tone}`} key={metric.label}>
          <div className="metric-topline">
            <span className="metric-icon"><Icon name={metric.icon} /></span>
            <span className="metric-index">0{index + 1}</span>
          </div>
          <p className="metric-value">{metric.value}</p>
          <h2>{metric.label}</h2>
          <p className="metric-detail">{metric.detail}</p>
        </article>
      ))}
    </section>
  );
}
