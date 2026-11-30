"use client";

import { useLocale } from "@/i18n/locale-provider";
import { translate } from "@/i18n/messages";

export function LocalizedSkipLink() {
  const { locale } = useLocale();
  return <a className="app-skip-link" href="#main-content">{translate(locale, "Skip to content")}</a>;
}
