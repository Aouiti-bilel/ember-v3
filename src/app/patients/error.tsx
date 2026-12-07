"use client";

import { useLocale } from "@/i18n/locale-provider";
import { translate } from "@/i18n/messages";

export default function PatientsError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { locale } = useLocale();
  const t = (text: string) => translate(locale, text);
  return <main className="patient-page patients-directory-page"><section className="patient-directory-empty" role="alert"><h1>{t("Could not load patient records")}</h1><p>{t("Please try again.")}</p><button className="button" onClick={() => reset()}>{t("Try again")}</button></section></main>;
}
