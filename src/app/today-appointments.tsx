import { appointments } from "@/lib/dashboard-data";
import { Icon } from "./dashboard-icon";

export function TodayAppointments() {
  return (
    <section className="panel appointments-panel" id="today-appointments" aria-labelledby="appointments-title">
      <div className="panel-heading">
        <div>
          <p className="section-kicker">YOUR DAY, IN ORDER</p>
          <h2 id="appointments-title">Today&apos;s appointments</h2>
        </div>
        <span className="appointment-total">{appointments.length} appointments</span>
      </div>
      <div className="appointment-list" role="list" aria-label="Today's appointments">
        {appointments.map((appointment) => (
          <article className="appointment-row" role="listitem" key={appointment.id}>
            <time className="appointment-time">{appointment.time}</time>
            <span className="avatar avatar-small">{appointment.initials}</span>
            <div className="appointment-person">
              <h3>{appointment.patient}</h3>
              <p>{appointment.reason}</p>
            </div>
            <span className={`appointment-status status-${appointment.status.toLowerCase().replaceAll(" ", "-")}`}>
              <span className="status-dot" />{appointment.status}
            </span>
            <span className="row-chevron" aria-hidden="true"><Icon name="chevron" /></span>
          </article>
        ))}
      </div>
      <p className="fixture-note">Sample schedule for dashboard preview</p>
    </section>
  );
}
