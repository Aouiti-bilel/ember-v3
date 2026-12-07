"use client";

import { SUPPORTED_LOCALES } from "@/i18n/config";
import { useLocale } from "@/i18n/locale-provider";
import type { Locale } from "@/i18n/types";

export function LandingLanguageSwitcher({ label }: { label: string }) {
  const { locale, messages, setLocale } = useLocale();
  return (
    <label className="landing-language">
      <span className="sr-only">{label}</span>
      <select aria-label={label} value={locale} onChange={(event) => setLocale(event.currentTarget.value as Locale)}>
        {SUPPORTED_LOCALES.map((option) => <option key={option} value={option}>{messages.language.options[option]}</option>)}
      </select>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" /></svg>
    </label>
  );
}
