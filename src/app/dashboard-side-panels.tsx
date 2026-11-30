import { nextConsultation, waitingPatients } from "@/lib/dashboard-data";
import { Icon } from "./dashboard-icon";
import Link from "next/link";

export function NextConsultationCard() {
  return (
    <section className="next-card" aria-labelledby="next-title">
      <div className="next-topline"><span className="next-symbol"><Icon name="stethoscope" /></span><span className="next-label">UP NEXT</span><span className="next-time">{nextConsultation.time}</span></div>
      <h2 id="next-title">Next consultation</h2>
      <div className="next-patient">
        <span className="avatar avatar-next">{nextConsultation.initials}</span>
        <div><h3>{nextConsultation.patient}</h3><p>{nextConsultation.reason}</p></div>
      </div>
      <div className="next-note"><span className="note-dot" />{nextConsultation.note}</div>
      <a className="next-link" href="#today-appointments">View in today&apos;s schedule <Icon name="arrow" /></a>
    </section>
  );
}

export function QuickActions() {
  return (
    <section className="panel quick-panel" aria-labelledby="quick-title">
      <div className="panel-heading compact-heading">
        <div><p className="section-kicker">SHORTCUTS</p><h2 id="quick-title">Quick actions</h2></div>
      </div>
      <div className="quick-links">
        <Link className="quick-link" href="/calendar">
          <span className="quick-icon quick-icon-green"><Icon name="calendar" /></span>
          <span><strong>Review schedule</strong><small>Go to today&apos;s appointments</small></span>
          <Icon name="chevron" className="quick-chevron" />
        </Link>
        <Link className="quick-link" href="/waiting-room">
          <span className="quick-icon quick-icon-peach"><Icon name="people" /></span>
          <span><strong>Check waiting room</strong><small>See patients waiting now</small></span>
          <Icon name="chevron" className="quick-chevron" />
        </Link>
      </div>
      <Link className="patients-shortcut" href="/patients">Manage patient records →</Link>
    </section>
  );
}

export function WaitingRoomSummary() {
  return (
    <section className="panel waiting-panel" id="waiting-room" aria-labelledby="waiting-title">
      <div className="panel-heading compact-heading">
        <div><p className="section-kicker">RIGHT NOW</p><h2 id="waiting-title">Waiting room</h2></div>
        <span className="waiting-count" aria-label={`${waitingPatients.length} patients waiting`}>{waitingPatients.length}</span>
      </div>
      <p className="waiting-caption">Patients ready for their consultation</p>
      <ul className="waiting-list">
        {waitingPatients.map((patient) => (
          <li className="waiting-person" key={patient.name}>
            <span className={`avatar avatar-${patient.color}`}>{patient.initials}</span>
            <span className="waiting-person-copy"><strong>{patient.name}</strong><small>{patient.since}</small></span>
            <span className="waiting-indicator" aria-hidden="true" />
          </li>
        ))}
      </ul>
      <p className="fixture-note">Sample waiting list for dashboard preview</p>
      <Link className="waiting-link" href="/waiting-room">Open Waiting Room <Icon name="arrow" /></Link>
    </section>
  );
}
