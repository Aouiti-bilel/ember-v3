"use client";

import { useActionState, useState } from "react";
import { saveAppointmentDurationAction, saveClinicDayAction, type AppointmentDurationActionState, type ClinicDayActionState } from "../appointments/actions";
import { APPOINTMENT_DURATION_PRESETS, formatAppointmentDuration } from "@/lib/appointment-domain";
import { useLocale } from "@/i18n/locale-provider";
import { translate } from "@/i18n/messages";

type Day = { weekday: number; isOpen: boolean; opensAt: string | null; closesAt: string | null; breakStartsAt: string | null; breakEndsAt: string | null };
const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function AppointmentDurationForm({ initialDuration }: { initialDuration: number }) {
  const { locale } = useLocale();
  const t = (text: string) => translate(locale, text);
  const [state, action, pending] = useActionState<AppointmentDurationActionState, FormData>(saveAppointmentDurationAction, {});
  const [duration, setDuration] = useState(initialDuration);
  const hours = Math.floor(duration / 60);
  const minutes = duration % 60;
  const isPreset = (APPOINTMENT_DURATION_PRESETS as readonly number[]).includes(duration);
  return <form action={action} className="clinic-day-form appointment-duration-form">
    <div className="clinic-day-header"><h2>{t("Appointment duration")}</h2><strong>{t("Current duration")}: {formatAppointmentDuration(duration)}</strong></div>
    <p className="form-hint">{t("This clinic-wide default applies to new appointments. Existing appointment durations stay unchanged.")}</p>
    <fieldset className="duration-presets"><legend>{t("Common durations")}</legend>{APPOINTMENT_DURATION_PRESETS.map((preset) => <label key={preset}><input type="radio" name="durationPreset" checked={duration === preset} onChange={() => setDuration(preset)} />{formatAppointmentDuration(preset)}</label>)}<label><input type="radio" name="durationPreset" checked={!isPreset} onChange={() => { if (isPreset) setDuration(90); }} />{t("Custom")}</label></fieldset>
    <div className="clinic-time-grid duration-custom"><label>{t("Hours")}<input type="number" min={0} max={4} name="hours" value={hours} onChange={(event) => setDuration(Number(event.target.value || 0) * 60 + minutes)} /></label><label>{t("Minutes")}<input type="number" min={0} max={59} name="minutes" value={minutes} onChange={(event) => setDuration(hours * 60 + Number(event.target.value || 0))} /></label></div>
    {state.error && <p className="form-error" role="alert">{t(state.error)}</p>}{state.saved && <p className="clinic-saved" role="status">{t("Saved")}</p>}
    <button className="button button-secondary" type="submit" disabled={pending}>{pending ? t("Saving…") : t("Save duration")}</button>
  </form>;
}

function ClinicDayForm({ day, weekday }: { day?: Day; weekday: number }) {
  const { locale } = useLocale();
  const t = (text: string) => translate(locale, text);
  const [state, action, pending] = useActionState<ClinicDayActionState, FormData>(saveClinicDayAction.bind(null, weekday), {});
  const values = state.values;
  return <form action={action} className="clinic-day-form">
    <div className="clinic-day-header"><h2>{t(weekdays[weekday - 1])}</h2><label className="clinic-open"><input type="checkbox" name="isOpen" defaultChecked={values?.isOpen ?? day?.isOpen ?? false} /> {t("Open")}</label></div>
    <div className="clinic-time-grid"><label>{t("Opens")}<input type="time" dir="ltr" name="opensAt" defaultValue={values?.opensAt ?? day?.opensAt ?? ""} /></label><label>{t("Closes")}<input type="time" dir="ltr" name="closesAt" defaultValue={values?.closesAt ?? day?.closesAt ?? ""} /></label><label>{t("Break starts")} <span>({t("optional")})</span><input type="time" dir="ltr" name="breakStartsAt" defaultValue={values?.breakStartsAt ?? day?.breakStartsAt ?? ""} /></label><label>{t("Break ends")} <span>({t("optional")})</span><input type="time" dir="ltr" name="breakEndsAt" defaultValue={values?.breakEndsAt ?? day?.breakEndsAt ?? ""} /></label></div>
    {state.error && <p className="form-error" role="alert">{t(state.error)}</p>}{state.saved && <p className="clinic-saved" role="status">{t("Saved")}</p>}
    <button className="button button-secondary" type="submit" disabled={pending}>{pending ? t("Saving…") : t("Save day")}</button>
  </form>;
}

export function ClinicDayForms({ days, appointmentDurationMinutes }: { days: Day[]; appointmentDurationMinutes: number }) {
  return <div className="clinic-days"><AppointmentDurationForm initialDuration={appointmentDurationMinutes} />{weekdays.map((_, index) => <ClinicDayForm key={index + 1} weekday={index + 1} day={days.find((day) => day.weekday === index + 1)} />)}</div>;
}
