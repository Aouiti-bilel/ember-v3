import type { Locale, TextDirection } from "./types";

export const SUPPORTED_LOCALES = ["en", "fr", "ar"] as const satisfies readonly Locale[];
export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE_NAME = "ember-v3-locale";
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;
export const CLINIC_TIME_ZONE = "Africa/Tunis";

const formatLocales: Record<Locale, string> = {
  en: "en-TN",
  fr: "fr-TN",
  ar: "ar-TN",
};

export function resolveLocale(value: unknown): Locale {
  return typeof value === "string" && SUPPORTED_LOCALES.some((locale) => locale === value)
    ? value as Locale
    : DEFAULT_LOCALE;
}

export function getTextDirection(locale: Locale): TextDirection {
  return locale === "ar" ? "rtl" : "ltr";
}

export function getIntlLocale(locale: Locale) {
  return formatLocales[locale];
}

export function formatDateTime(
  locale: Locale,
  value: Date | number,
  options: Omit<Intl.DateTimeFormatOptions, "timeZone" | "numberingSystem"> = {},
) {
  return new Intl.DateTimeFormat(getIntlLocale(locale), {
    ...options,
    timeZone: CLINIC_TIME_ZONE,
    numberingSystem: "latn",
  }).format(value);
}

export function formatNumber(
  locale: Locale,
  value: number,
  options: Omit<Intl.NumberFormatOptions, "numberingSystem"> = {},
) {
  return new Intl.NumberFormat(getIntlLocale(locale), {
    ...options,
    numberingSystem: "latn",
  }).format(value);
}

export function formatDateOfBirth(locale: Locale, value: string | null | undefined) {
  if (!value) return "";
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, 12));
  if (Number.isNaN(date.valueOf()) || date.toISOString().slice(0, 10) !== value) return value;
  return formatDateTime(locale, date, { dateStyle: "long" });
}
