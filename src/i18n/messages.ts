import { ar } from "./messages/ar";
import { en } from "./messages/en";
import { fr } from "./messages/fr";
import type { Locale } from "./types";

export const messages = { en, fr, ar } as const;
const catalogs: Record<Locale, { language: { label: string; options: Record<Locale, string> }; text: Record<string, string> }> = messages;

export function getMessages(locale: Locale) {
  return catalogs[locale];
}

/** Missing catalog entries remain readable in English while being easy to detect in tests. */
export function translate(locale: Locale, key: string): string {
  return catalogs[locale].text[key] ?? catalogs.en.text[key] ?? key;
}

export function translateEnum(locale: Locale, value: string): string {
  const labels: Record<string, string> = {
    SCHEDULED: "Pending confirmation", CONFIRMED: "Booked", WAITING: "Waiting", IN_CONSULTATION: "In consultation",
    COMPLETED: "Completed", CANCELLED: "Cancelled", NO_SHOW: "No-show", LEFT: "Left",
    CONSULTATION: "Consultation", FOLLOW_UP: "Follow-up", CHECK_UP: "Check-up", EMERGENCY: "Emergency",
    WALK_IN: "Walk-in", IN_PERSON: "In person",
  };
  return translate(locale, labels[value] ?? "Unknown");
}
