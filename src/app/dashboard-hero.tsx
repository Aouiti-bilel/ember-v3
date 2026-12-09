import { Icon } from "./dashboard-icon";
import { getRequestLocale } from "@/i18n/server";
import { formatDateTime } from "@/i18n/config";
import { translate } from "@/i18n/messages";

export async function DashboardHero() {
  const locale = await getRequestLocale();
  const today = formatDateTime(locale, new Date(), { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  const t = (key: string) => translate(locale, key);

  return (
    <section className="medical-hero" aria-labelledby="dashboard-title">
      <div className="hero-copy">
        <p className="eyebrow"><span className="eyebrow-dot" /> {t("YOUR CLINIC AT A GLANCE")}</p>
        <h1 id="dashboard-title">{t("Good morning, Doctor")}<span>.</span></h1>
        <p className="hero-description">{t("A clear view of today, so you can focus on the people who matter.")}</p>
      </div>
      <div className="hero-date"><Icon name="calendar" className="hero-date-icon" /><span dir="auto" className="bidi-isolate">{today}</span></div>
      <div className="hero-botanical" aria-hidden="true"><span /><span /><span /><span /><span /><span /></div>
    </section>
  );
}
