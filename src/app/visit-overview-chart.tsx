import { visitOverview } from "@/lib/dashboard-data";

const totalVisits = visitOverview.reduce((sum, item) => sum + item.count, 0);
const circumference = 2 * Math.PI * 48;
const visitSegments = visitOverview.map((item, index) => ({
  ...item,
  length: (item.count / totalVisits) * circumference,
  offset: visitOverview.slice(0, index).reduce((sum, previous) => sum + (previous.count / totalVisits) * circumference, 0),
}));

export function VisitOverviewChart() {
  return (
    <section className="panel visit-panel" aria-labelledby="visit-title">
      <div className="panel-heading">
        <div>
          <p className="section-kicker">VISIT MIX</p>
          <h2 id="visit-title">Visit overview</h2>
        </div>
        <span className="subtle-icon" aria-hidden="true">•••</span>
      </div>
      <p className="chart-subtitle">This month by visit type</p>
      <div className="visit-chart-content">
        <figure className="donut-figure">
          <svg className="donut-chart" viewBox="0 0 140 140" role="img" aria-labelledby="visit-chart-title visit-chart-description">
            <title id="visit-chart-title">Visit overview by type</title>
            <desc id="visit-chart-description">{visitOverview.map((item) => `${item.label}: ${item.count}`).join(", ")}.</desc>
            <circle className="donut-track" cx="70" cy="70" r="48" />
            {visitSegments.map((item) => <circle key={item.label} cx="70" cy="70" r="48" fill="none" stroke={item.color} strokeWidth="14" strokeDasharray={`${item.length} ${circumference - item.length}`} strokeDashoffset={-item.offset} transform="rotate(-90 70 70)" />)}
            <text className="donut-total" x="70" y="68" textAnchor="middle">{totalVisits}</text>
            <text className="donut-caption" x="70" y="85" textAnchor="middle">visits</text>
          </svg>
          <figcaption className="sr-only">{totalVisits} visits in the selected period.</figcaption>
        </figure>
        <ul className="visit-legend" aria-label="Visit types">
          {visitOverview.map((item) => (
            <li key={item.label}>
              <span className="visit-legend-name"><span className="visit-dot" style={{ backgroundColor: item.color }} />{item.label}</span>
              <span className="visit-legend-value">{item.count}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
