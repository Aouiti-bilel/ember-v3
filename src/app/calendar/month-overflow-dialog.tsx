"use client";

import Link from "next/link";
import { useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

const subscribeToPortalRoot = () => () => {};
const getPortalRoot = () => document.body;
const getServerPortalRoot = () => null;

export type MonthOverflowAppointment = {
  id: string;
  statusClass: string;
  startLabel: string;
  endLabel: string;
  patientName: string;
  durationLabel: string;
  statusLabel: string;
};

export function MonthOverflowDialog({
  id,
  dateLabel,
  title,
  moreLabel,
  moreVisualLabel,
  closeLabel,
  appointments,
}: {
  id: string;
  dateLabel: string;
  title: string;
  moreLabel: string;
  moreVisualLabel: string;
  closeLabel: string;
  appointments: MonthOverflowAppointment[];
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const portalRoot = useSyncExternalStore(subscribeToPortalRoot, getPortalRoot, getServerPortalRoot);

  return <>
    <button className="calendar-more-button" type="button" aria-haspopup="dialog" aria-controls={id} aria-label={`+${appointments.length} ${moreLabel}`} onClick={() => dialogRef.current?.showModal()}>
      <span aria-hidden="true">+{appointments.length}</span><span>{moreVisualLabel}</span>
    </button>
    {portalRoot && createPortal(<dialog ref={dialogRef} id={id} className="calendar-overflow-dialog" aria-labelledby={`${id}-title`}>
      <header className="calendar-overflow-header">
        <div><span className="patient-eyebrow">{dateLabel}</span><h2 id={`${id}-title`}>{title}</h2></div>
        <button className="calendar-overflow-close" type="button" aria-label={closeLabel} onClick={() => dialogRef.current?.close()}>×</button>
      </header>
      <ul className="calendar-overflow-list">
        {appointments.map((appointment) => <li key={appointment.id}>
          <Link className={`calendar-event calendar-event-${appointment.statusClass}`} href={`/appointments/${appointment.id}`}>
            <span className="calendar-event-time"><time>{appointment.startLabel}</time><span aria-hidden="true">–</span><time>{appointment.endLabel}</time></span>
            <strong dir="auto">{appointment.patientName}</strong>
            <span className="calendar-event-meta">{appointment.durationLabel} <span aria-hidden="true">·</span> {appointment.statusLabel}</span>
          </Link>
        </li>)}
      </ul>
    </dialog>, portalRoot)}
  </>;
}
