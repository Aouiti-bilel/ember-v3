import { getRequestLocale } from "@/i18n/server";
import { translate } from "@/i18n/messages";

export default async function PatientsLoading() {
  const locale = await getRequestLocale();
  return <main className="patient-page patients-directory-page" aria-busy="true">
    <div className="patient-directory-loading" role="status" aria-label={translate(locale, "Loading patients…")}>
      <span className="patient-loading-line patient-loading-title" />
      <div className="patient-loading-metrics"><span /><span /><span /><span /></div>
      <span className="patient-loading-line patient-loading-search" />
      <span className="patient-loading-table" />
    </div>
  </main>;
}
