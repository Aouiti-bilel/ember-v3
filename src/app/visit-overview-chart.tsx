import type { DashboardData } from "@/lib/dashboard-data";
import { getRequestLocale } from "@/i18n/server";
import { translate, translateEnum } from "@/i18n/messages";
import { formatNumber } from "@/i18n/config";

const circumference = 2 * Math.PI * 48;

export async function VisitOverviewChart({ visits }: { visits: DashboardData["visitOverview"] }) {
  const locale = await getRequestLocale();
  const t = (text: string) => translate(locale, text);
  const totalVisits = visits.reduce((sum, item) => sum + item.count, 0);
  const visitSegments = visits.map((item, index) => {
    const length = totalVisits === 0 ? 0 : (item.count / totalVisits) * circumference;
    const offset = visits.slice(0, index).reduce((sum, previous) => sum + (totalVisits === 0 ? 0 : (previous.count / totalVisits) * circumference), 0);
    return { ...item, length, offset };
  });
  return (
    <section className="panel visit-panel" aria-labelledby="visit-title">
      <div className="panel-heading">
        <div>
          <p className="section-kicker">{t("VISIT MIX")}</p>
          <h2 id="visit-title">{t("Visit overview")}</h2>
        </div>
        <span className="subtle-icon" aria-hidden="true">•••</span>
      </div>
      <p className="chart-subtitle">{t("Completed visits this month by type")}</p>
      <div className="visit-chart-content">
        <figure className="donut-figure">
          <svg className="donut-chart" viewBox="0 0 140 140" role="img" aria-labelledby="visit-chart-title visit-chart-description">
            <title id="visit-chart-title">{t("Visit overview by type")}</title>
            <desc id="visit-chart-description">{visits.map((item) => `${translateEnum(locale, item.label)}: ${formatNumber(locale, item.count)}`).join(", ")}.</desc>
            <circle className="donut-track" cx="70" cy="70" r="48" />
            {visitSegments.map((item) => <circle key={item.label} cx="70" cy="70" r="48" fill="none" stroke={item.color} strokeWidth="14" strokeDasharray={`${item.length} ${circumference - item.length}`} strokeDashoffset={-item.offset} transform="rotate(-90 70 70)" />)}
            <text className="donut-total" x="70" y="68" textAnchor="middle">{formatNumber(locale, totalVisits)}</text>
            <text className="donut-caption" x="70" y="85" textAnchor="middle">{t("visits")}</text>
          </svg>
          <figcaption className="sr-only">{formatNumber(locale, totalVisits)} {t("visits in the selected period.")}</figcaption>
        </figure>
        <ul className="visit-legend" aria-label={t("Visit types")}>
          {visits.map((item) => (
            <li key={item.label}>
              <span className="visit-legend-name"><span className="visit-dot" style={{ backgroundColor: item.color }} />{translateEnum(locale, item.label)}</span>
              <span className="visit-legend-value">{formatNumber(locale, item.count)}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
