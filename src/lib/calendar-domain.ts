export type TimedAppointment = { id: string; date: Date; durationMinutes: number };

/** Group appointments whose occupied intervals overlap so the day timeline can render them together. */
export function groupOverlappingAppointments<T extends TimedAppointment>(appointments: readonly T[]) {
  const sorted = [...appointments].sort((a, b) => a.date.getTime() - b.date.getTime());
  const groups: T[][] = [];
  let groupEnd = Number.NEGATIVE_INFINITY;

  for (const appointment of sorted) {
    const end = appointment.date.getTime() + appointment.durationMinutes * 60_000;
    const current = groups.at(-1);
    if (!current || appointment.date.getTime() >= groupEnd) {
      groups.push([appointment]);
      groupEnd = end;
    } else {
      current.push(appointment);
      groupEnd = Math.max(groupEnd, end);
    }
  }

  return groups;
}
