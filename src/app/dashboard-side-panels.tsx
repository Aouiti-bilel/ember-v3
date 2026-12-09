import type { DashboardData } from "@/lib/dashboard-data";
import { Icon } from "./dashboard-icon";
import Link from "next/link";
import { getRequestLocale } from "@/i18n/server";
import { translate } from "@/i18n/messages";
import { formatDateTime, formatNumber } from "@/i18n/config";
import { translateEnum } from "@/i18n/messages";
import { DashboardEmptyIllustration } from "./dashboard-empty-illustration";

export async function NextConsultationCard({ appointment }: { appointment: DashboardData["nextConsultation"] }) {
  const locale = await getRequestLocale();
  const t = (text: string) => translate(locale, text);
  if (!appointment) {
    return <section className="next-card next-card-empty" aria-labelledby="next-title"><div className="next-topline"><span className="next-symbol"><Icon name="calendar" /></span><span className="next-label">{t("UP NEXT")}</span></div><h2 id="next-title">{t("Next consultation")}</h2><div className="dashboard-empty-state"><DashboardEmptyIllustration kind="consultation" /><p>{t("No consultation planned")}</p><Link className="next-link" href="/calendar">{t("Open agenda")} <Icon name="arrow" /></Link></div></section>;
  }
  return (
    <section className="next-card" aria-labelledby="next-title">
      <div className="next-topline"><span className="next-symbol"><Icon name="stethoscope" /></span><span className="next-label">{t("UP NEXT")}</span><span className="next-time" dir="auto" lang={locale}>{formatDateTime(locale, appointment.date, { dateStyle: "medium", timeStyle: "short" })}</span></div>
      <h2 id="next-title">{t("Next consultation")}</h2>
      <div className="next-patient">
        <span className="avatar avatar-next" dir="ltr">{appointment.initials}</span>
        <div><h3 dir="auto">{appointment.patient}</h3><p>{translateEnum(locale, appointment.type)}</p></div>
      </div>
      <div className="next-note"><span className="note-dot" />{t("Upcoming appointment")}</div>
      <Link className="next-link" href={`/appointments/${appointment.id}`}>{t("Open")} <Icon name="arrow" /></Link>
    </section>
  );
}

export async function QuickActions() {
  const locale = await getRequestLocale();
  const t = (text: string) => translate(locale, text);
  return (
    <section className="panel quick-panel" aria-labelledby="quick-title">
      <div className="panel-heading compact-heading">
        <div><p className="section-kicker">{t("SHORTCUTS")}</p><h2 id="quick-title">{t("Quick actions")}</h2></div>
      </div>
      <div className="quick-links">
        <Link className="quick-link" href="/calendar">
          <span className="quick-icon quick-icon-green"><Icon name="calendar" /></span>
          <span><strong>{t("Review schedule")}</strong><small>{t("Go to today's appointments")}</small></span>
          <Icon name="chevron" className="quick-chevron" />
        </Link>
        <Link className="quick-link" href="/waiting-room">
          <span className="quick-icon quick-icon-peach"><Icon name="people" /></span>
          <span><strong>{t("Check waiting room")}</strong><small>{t("See patients waiting now")}</small></span>
          <Icon name="chevron" className="quick-chevron" />
        </Link>
      </div>
      <Link className="patients-shortcut" href="/patients">{t("Manage patient records")} <Icon name="arrow" /></Link>
    </section>
  );
}

export async function WaitingRoomSummary({ patients }: { patients: DashboardData["waitingPatients"] }) {
  const locale = await getRequestLocale();
  const t = (text: string) => translate(locale, text);
  return (
    <section className="panel waiting-panel" id="waiting-room" aria-labelledby="waiting-title">
      <div className="panel-heading compact-heading">
        <div><p className="section-kicker">{t("RIGHT NOW")}</p><h2 id="waiting-title">{t("Waiting room")}</h2></div>
        <span className="waiting-count" aria-label={`${formatNumber(locale, patients.length)} ${t("patients waiting")}`}>{formatNumber(locale, patients.length)}</span>
      </div>
      <p className="waiting-caption">{t("Patients ready for their consultation")}</p>
      <ul className="waiting-list">
        {patients.length === 0 && <li className="waiting-empty-state"><DashboardEmptyIllustration kind="waiting" /><span>{t("No patients waiting")}</span></li>}
        {patients.map((patient) => (
          <li className="waiting-person" key={patient.id}>
            <span className={`avatar avatar-${patient.color}`} dir="ltr">{patient.initials}</span>
            <span className="waiting-person-copy"><strong dir="auto">{patient.name}</strong><small>{patient.since ? formatDateTime(locale, patient.since, { timeStyle: "short" }) : "—"}</small></span>
            <span className="waiting-indicator" aria-hidden="true" />
          </li>
        ))}
      </ul>
      <Link className="waiting-link" href="/waiting-room">{t("Open Waiting Room")} <Icon name="arrow" /></Link>
    </section>
  );
}
