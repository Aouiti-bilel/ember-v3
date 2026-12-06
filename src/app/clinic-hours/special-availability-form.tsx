"use client";

import { useActionState } from "react";
import { useLocale } from "@/i18n/locale-provider";
import { translate } from "@/i18n/messages";
import { instantToLocalDateTime } from "@/lib/appointment-domain";
import { addClinicBlockedPeriodAction, removeClinicBlockedPeriodAction, removeClinicDateOverrideAction, saveClinicDateOverrideAction, type ClinicAvailabilityActionState } from "../appointments/actions";

type Override = { date: Date; isOpen: boolean; opensAt: string | null; closesAt: string | null; label: string | null };
type BlockedPeriod = { id: string; startsAt: Date; endsAt: Date; label: string | null };

function AvailabilityFormStatus({ state }: { state: ClinicAvailabilityActionState }) {
  const { locale } = useLocale();
  const t = (text: string) => translate(locale, text);
  return state.error ? <p className="form-error" role="alert">{t(state.error)}</p> : state.saved ? <p className="clinic-saved" role="status">{t("Saved")}</p> : null;
}

function DateOverrideForm() {
  const [state, action, pending] = useActionState<ClinicAvailabilityActionState, FormData>(saveClinicDateOverrideAction, {});
  const { locale } = useLocale();
  const t = (text: string) => translate(locale, text);
  return <form action={action} className="clinic-day-form special-availability-form">
    <h2>{t("Holiday or date-specific hours")}</h2>
    <p className="form-hint">{t("Set a date closed for a holiday or override the regular weekly hours for one date.")}</p>
    <label>{t("Date")}<input type="date" name="date" required /></label>
    <label>{t("Label")}<input name="label" maxLength={120} placeholder={t("Holiday name or note")} /></label>
    <label className="clinic-open"><input type="checkbox" name="isOpen" defaultChecked /> {t("Open on this date")}</label>
    <div className="clinic-time-grid"><label>{t("Opens")}<input type="time" name="opensAt" /></label><label>{t("Closes")}<input type="time" name="closesAt" /></label><label>{t("Break starts")}<input type="time" name="breakStartsAt" /></label><label>{t("Break ends")}<input type="time" name="breakEndsAt" /></label></div>
    <AvailabilityFormStatus state={state} />
    <button className="button button-secondary" type="submit" disabled={pending}>{pending ? t("Saving…") : t("Save date hours")}</button>
  </form>;
}

function BlockedPeriodForm() {
  const [state, action, pending] = useActionState<ClinicAvailabilityActionState, FormData>(addClinicBlockedPeriodAction, {});
  const { locale } = useLocale();
  const t = (text: string) => translate(locale, text);
  return <form action={action} className="clinic-day-form special-availability-form">
    <h2>{t("Block a period")}</h2>
    <p className="form-hint">{t("Block time for leave, maintenance, or another closure. Existing appointments are preserved.")}</p>
    <div className="clinic-time-grid"><label>{t("Starts")}<input type="datetime-local" name="startsAt" required /></label><label>{t("Ends")}<input type="datetime-local" name="endsAt" required /></label></div>
    <label>{t("Reason")}<input name="label" maxLength={120} /></label>
    <AvailabilityFormStatus state={state} />
    <button className="button button-secondary" type="submit" disabled={pending}>{pending ? t("Saving…") : t("Add blocked period")}</button>
  </form>;
}

function RemoveOverrideForm({ date }: { date: string }) {
  const [state, action, pending] = useActionState<ClinicAvailabilityActionState, FormData>(removeClinicDateOverrideAction, {});
  const { locale } = useLocale(); const t = (text: string) => translate(locale, text);
  return <form action={action}><input type="hidden" name="date" value={date} /><AvailabilityFormStatus state={state} /><button className="button button-secondary" type="submit" disabled={pending}>{t("Remove")}</button></form>;
}

function RemoveBlockedForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState<ClinicAvailabilityActionState, FormData>(removeClinicBlockedPeriodAction, {});
  const { locale } = useLocale(); const t = (text: string) => translate(locale, text);
  return <form action={action}><input type="hidden" name="id" value={id} /><AvailabilityFormStatus state={state} /><button className="button button-secondary" type="submit" disabled={pending}>{t("Remove")}</button></form>;
}

export function SpecialAvailabilityForms({ overrides, blockedPeriods }: { overrides: Override[]; blockedPeriods: BlockedPeriod[] }) {
  const { locale } = useLocale();
  const t = (text: string) => translate(locale, text);
  return <section className="special-availability">
    <h2>{t("Date exceptions and blocked periods")}</h2>
    <div className="special-availability-grid"><DateOverrideForm /><BlockedPeriodForm /></div>
    {overrides.length > 0 && <div className="availability-list"><h3>{t("Date-specific hours")}</h3><ul>{overrides.map((item) => <li key={item.date.toISOString()}><span><strong>{item.date.toISOString().slice(0, 10)}{item.label ? ` · ${item.label}` : ""}</strong><small>{item.isOpen ? `${item.opensAt}–${item.closesAt}` : t("Closed")}</small></span><RemoveOverrideForm date={item.date.toISOString().slice(0, 10)} /></li>)}</ul></div>}
    {blockedPeriods.length > 0 && <div className="availability-list"><h3>{t("Blocked periods")}</h3><ul>{blockedPeriods.map((item) => <li key={item.id}><span><strong>{instantToLocalDateTime(item.startsAt).replace("T", " ")}–{instantToLocalDateTime(item.endsAt).replace("T", " ")}</strong><small>{item.label || t("Unavailable")}</small></span><RemoveBlockedForm id={item.id} /></li>)}</ul></div>}
  </section>;
}
