import { weeklyAppointments } from "@/lib/dashboard-data";

const chartWidth = 620;
const chartHeight = 220;
const plotTop = 14;
const plotBottom = 177;
const maxValue = 15;
const weeklyTotal = weeklyAppointments.reduce((sum, item) => sum + item.count, 0);

export function WeeklyAppointmentsChart() {
  const barWidth = 38;
  const gap = 43;
  const startX = 32;

  return (
    <section className="panel chart-panel" aria-labelledby="weekly-title">
      <div className="panel-heading">
        <div>
          <p className="section-kicker">THIS WEEK</p>
          <h2 id="weekly-title">Weekly appointments</h2>
        </div>
        <span className="chart-range">Last 7 days</span>
      </div>
      <p className="chart-subtitle">Appointments scheduled each day</p>
      <figure className="chart-figure">
        <svg className="weekly-chart" viewBox={`0 0 ${chartWidth} ${chartHeight}`} role="img" aria-labelledby="weekly-chart-title weekly-chart-description">
          <title id="weekly-chart-title">Appointments over the last seven days</title>
          <desc id="weekly-chart-description">{weeklyAppointments.map((item) => `${item.day} ${item.count}`).join(", ")}.</desc>
          {[0, 5, 10, 15].map((value) => {
            const y = plotBottom - (value / maxValue) * (plotBottom - plotTop);
            return <g key={value}><line className="chart-gridline" x1="26" x2="604" y1={y} y2={y} /><text className="chart-axis-label" x="2" y={y + 4}>{value}</text></g>;
          })}
          {weeklyAppointments.map((item, index) => {
            const x = startX + index * (barWidth + gap);
            const barHeight = (item.count / maxValue) * (plotBottom - plotTop);
            const y = plotBottom - barHeight;
            return <g key={item.day}>
              <rect className="chart-bar" x={x} y={y} width={barWidth} height={barHeight} rx="9" />
              <text className="chart-value-label" x={x + barWidth / 2} y={y - 9} textAnchor="middle">{item.count}</text>
              <text className="chart-day-label" x={x + barWidth / 2} y="205" textAnchor="middle">{item.day}</text>
            </g>;
          })}
        </svg>
        <figcaption className="sr-only">Weekly appointment counts are shown as a bar chart.</figcaption>
      </figure>
      <div className="chart-footnote"><span className="legend-dot" /> Appointment count <span className="chart-footnote-total">{weeklyTotal} total</span></div>
    </section>
  );
}
