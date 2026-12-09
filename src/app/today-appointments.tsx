import type { DashboardData } from "@/lib/dashboard-data";
import { Icon } from "./dashboard-icon";
import { getRequestLocale } from "@/i18n/server";
import { translate } from "@/i18n/messages";
import { formatDateTime, formatNumber } from "@/i18n/config";
import { translateEnum } from "@/i18n/messages";
import { DashboardEmptyIllustration } from "./dashboard-empty-illustration";

export async function TodayAppointments({ appointments }: { appointments: DashboardData["todayAppointments"] }) {
  const locale = await getRequestLocale();
  const t = (text: string) => translate(locale, text);
  return (
    <section className="panel appointments-panel" id="today-appointments" aria-labelledby="appointments-title">
      <div className="panel-heading">
        <div>
          <p className="section-kicker">{t("YOUR DAY, IN ORDER")}</p>
          <h2 id="appointments-title">{t("Today's appointments")}</h2>
        </div>
        <span className="appointment-total">{formatNumber(locale, appointments.length)} {t("appointments")}</span>
      </div>
      <div className="appointment-list" role="list" aria-label={t("Today's appointments")}>
        {appointments.length === 0 && <div className="dashboard-empty-state dashboard-empty-state-appointments" role="listitem"><DashboardEmptyIllustration kind="appointments" /><p>{t("No appointments today")}</p></div>}
        {appointments.map((appointment) => (
          <article className="appointment-row" role="listitem" key={appointment.id}>
            <time className="appointment-time bidi-isolate" dir="auto" lang={locale} dateTime={appointment.date.toISOString()}>{formatDateTime(locale, appointment.date, { timeStyle: "short" })}</time>
            <span className="avatar avatar-small" dir="ltr">{appointment.initials}</span>
            <div className="appointment-person">
              <h3 dir="auto">{appointment.patient}</h3>
              <p>{translateEnum(locale, appointment.type)}</p>
            </div>
            <span className={`appointment-status status-${appointment.status.toLowerCase().replaceAll("_", "-")}`}>
              <span className="status-dot" />{translateEnum(locale, appointment.status)}
            </span>
            <span className="row-chevron" aria-hidden="true"><Icon name="chevron" /></span>
          </article>
        ))}
      </div>
    </section>
  );
}
