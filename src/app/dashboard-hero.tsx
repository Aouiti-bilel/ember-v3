import { Icon } from "./dashboard-icon";
import { getRequestLocale } from "@/i18n/server";
import { formatDateTime } from "@/i18n/config";
import { translate } from "@/i18n/messages";

export async function DashboardHero() {
  const locale = await getRequestLocale();
  const today = formatDateTime(locale, new Date(), { weekday: "long", month: "long", day: "numeric" });
  const t = (key: string) => translate(locale, key);

  return (
    <section className="medical-hero" aria-labelledby="dashboard-title">
      <div className="hero-copy">
        <p className="eyebrow"><span className="eyebrow-dot" /> {t("YOUR CLINIC AT A GLANCE")}</p>
        <h1 id="dashboard-title">{t("Good morning, Doctor")}<span>.</span></h1>
        <p className="hero-description">{t("A clear view of today, so you can focus on the people who matter.")}</p>
        <div className="hero-date"><span className="date-mark" aria-hidden="true" dir="auto">{today.slice(0, 1)}</span><span dir="auto" className="bidi-isolate">{today}</span></div>
      </div>
      <div className="hero-art" aria-hidden="true">
        <div className="hero-orbit orbit-one" />
        <div className="hero-orbit orbit-two" />
        <div className="hero-cross"><Icon name="stethoscope" /></div>
        <div className="hero-stamp"><Icon name="heart" /><span>{t("Care comes first")}</span></div>
        <span className="hero-sparkle sparkle-one">✳</span>
        <span className="hero-sparkle sparkle-two">✳</span>
      </div>
    </section>
  );
}
