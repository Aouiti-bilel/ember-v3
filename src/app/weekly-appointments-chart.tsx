import type { DashboardData } from "@/lib/dashboard-data";
import { getRequestLocale } from "@/i18n/server";
import { translate } from "@/i18n/messages";
import { formatNumber } from "@/i18n/config";
import { DashboardEmptyIllustration } from "./dashboard-empty-illustration";

const chartWidth = 620;
const chartHeight = 220;
const plotTop = 14;
const plotBottom = 177;
export async function WeeklyAppointmentsChart({ appointments }: { appointments: DashboardData["weeklyAppointments"] }) {
  const locale = await getRequestLocale();
  const t = (text: string) => translate(locale, text);
  const barWidth = 38;
  const gap = 43;
  const startX = 32;
  const weeklyTotal = appointments.reduce((sum, item) => sum + item.count, 0);
  const maxValue = Math.max(5, Math.ceil(Math.max(...appointments.map((item) => item.count), 0) / 5) * 5);

  return (
    <section className="panel chart-panel" aria-labelledby="weekly-title">
      <div className="panel-heading">
        <div>
          <p className="section-kicker">{t("THIS WEEK")}</p>
          <h2 id="weekly-title">{t("Weekly appointments")}</h2>
        </div>
        <span className="chart-range">{t("Last 7 days")}</span>
      </div>
      <p className="chart-subtitle">{t("Appointments scheduled each day")}</p>
      {weeklyTotal === 0 ? (
        <div className="dashboard-chart-empty">
          <DashboardEmptyIllustration kind="activity" />
          <p>{t("No activity this week")}</p>
        </div>
      ) : <figure className="chart-figure">
        <svg className="weekly-chart" viewBox={`0 0 ${chartWidth} ${chartHeight}`} role="img" aria-labelledby="weekly-chart-title weekly-chart-description">
          <title id="weekly-chart-title">{t("Appointments over the last seven days")}</title>
          <desc id="weekly-chart-description">{appointments.map((item) => `${t(item.day)} ${formatNumber(locale, item.count)}`).join(", ")}.</desc>
          {[0, 5, 10, 15].map((value) => {
            const y = plotBottom - (value / maxValue) * (plotBottom - plotTop);
            return <g key={value}><line className="chart-gridline" x1="26" x2="604" y1={y} y2={y} /><text className="chart-axis-label" x="2" y={y + 4}>{formatNumber(locale, value)}</text></g>;
          })}
          {appointments.map((item, index) => {
            const x = startX + index * (barWidth + gap);
            const barHeight = (item.count / maxValue) * (plotBottom - plotTop);
            const y = plotBottom - barHeight;
            return <g key={item.day}>
              <rect className="chart-bar" x={x} y={y} width={barWidth} height={barHeight} rx="9" />
              <text className="chart-value-label" x={x + barWidth / 2} y={y - 9} textAnchor="middle">{formatNumber(locale, item.count)}</text>
              <text className="chart-day-label" x={x + barWidth / 2} y="205" textAnchor="middle">{t(item.day)}</text>
            </g>;
          })}
        </svg>
        <figcaption className="sr-only">{t("Weekly appointment counts are shown as a bar chart.")}</figcaption>
      </figure>}
      {weeklyTotal > 0 && <div className="chart-footnote"><span className="legend-dot" /> {t("Appointment count")} <span className="chart-footnote-total">{formatNumber(locale, weeklyTotal)} {t("total")}</span></div>}
    </section>
  );
}
