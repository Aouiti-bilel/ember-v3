import type { DashboardMetric } from "@/lib/dashboard-data";
import { Icon } from "./dashboard-icon";
import { getRequestLocale } from "@/i18n/server";
import { translate } from "@/i18n/messages";
import { formatNumber } from "@/i18n/config";

export async function DashboardMetrics({ metrics }: { metrics: DashboardMetric[] }) {
  const locale = await getRequestLocale();
  const t = (text: string) => translate(locale, text);
  return (
    <section className="metrics-grid" aria-label={t("Today's clinic summary")}>
      {metrics.map((metric, index) => (
        <article className={`metric-card metric-${metric.tone}`} key={metric.label}>
          <div className="metric-topline">
            <span className="metric-icon"><Icon name={metric.icon} /></span>
            <span className="metric-index">0{index + 1}</span>
          </div>
          <p className="metric-value">{formatNumber(locale, metric.value)}</p>
          <h2>{t(metric.label)}</h2>
          <p className="metric-detail">{t(metric.detail)}</p>
        </article>
      ))}
    </section>
  );
}
