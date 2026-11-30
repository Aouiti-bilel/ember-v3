"use client";

import { useActionState } from "react";
import { saveClinicDayAction, type ClinicDayActionState } from "../appointments/actions";
import { useLocale } from "@/i18n/locale-provider";
import { translate } from "@/i18n/messages";

type Day = { weekday: number; isOpen: boolean; opensAt: string | null; closesAt: string | null; breakStartsAt: string | null; breakEndsAt: string | null };
const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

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

export function ClinicDayForms({ days }: { days: Day[] }) {
  return <div className="clinic-days">{weekdays.map((_, index) => <ClinicDayForm key={index + 1} weekday={index + 1} day={days.find((day) => day.weekday === index + 1)} />)}</div>;
}
