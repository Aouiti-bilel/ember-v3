import { getRequestLocale } from "@/i18n/server";
import { translate } from "@/i18n/messages";

export default async function DashboardLoading() {
  const locale = await getRequestLocale();
  return (
    <main className="dashboard-shell dashboard-loading" role="status" aria-label={translate(locale, "Loading dashboard")}>
      <span className="sr-only">{translate(locale, "Loading dashboard")}</span>
      <div className="dashboard-loading-hero" aria-hidden="true" />
      <div className="dashboard-loading-metrics" aria-hidden="true">{[0, 1, 2, 3].map((item) => <div className="dashboard-loading-card" key={item} />)}</div>
      <div className="dashboard-loading-grid" aria-hidden="true"><div /><div /></div>
      <div className="dashboard-loading-grid dashboard-loading-grid-lower" aria-hidden="true"><div /><div /></div>
    </main>
  );
}
