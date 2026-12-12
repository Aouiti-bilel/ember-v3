import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { DEFAULT_LOCALE, SUPPORTED_LOCALES, formatDateOfBirth, formatDateTime, formatNumber, getIntlLocale, getTextDirection, resolveLocale } from "./config";
import { getMessages, messages, translate, translateEnum } from "./messages";

describe("localization configuration", () => {
  function readApplicationSource(directory: string): string[] {
    return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
      const entryPath = path.join(directory, entry.name);
      return entry.isDirectory() ? readApplicationSource(entryPath) : entry.name.endsWith(".tsx") ? [readFileSync(entryPath, "utf8")] : [];
    });
  }
  it("defaults invalid preferences to English and assigns the approved directions", () => {
    expect(DEFAULT_LOCALE).toBe("en");
    expect(resolveLocale(undefined)).toBe("en");
    expect(resolveLocale("unsupported")).toBe("en");
    expect(resolveLocale("fr")).toBe("fr");
    expect(getTextDirection("en")).toBe("ltr");
    expect(getTextDirection("fr")).toBe("ltr");
    expect(getTextDirection("ar")).toBe("rtl");
  });

  it("provides the same typed language-selection messages for each supported locale", () => {
    for (const locale of SUPPORTED_LOCALES) {
      expect(getMessages(locale).language.label).toBeTruthy();
      expect(Object.keys(getMessages(locale).language.options).sort()).toEqual(["ar", "en", "fr"]);
    }
  });

  it("keeps all text catalog keys complete across supported locales", () => {
    const keys = Object.keys(messages.en.text).sort();
    for (const locale of SUPPORTED_LOCALES) {
      const missing = keys.filter((key) => !(key in messages[locale].text));
      const extra = Object.keys(messages[locale].text).filter((key) => !keys.includes(key));
      expect({ missing, extra }, locale).toEqual({ missing: [], extra: [] });
    }
  });

  it("translates each catalog entry except documented shared terms", () => {
    const sharedFrenchTerms = new Set(["Patient", "Patients", "Type", "Consultation", "Routine", "Standard", "30 minutes", "minutes", "visits", "Navigation", "Notifications", "Notes", "Documentation", "Total"]);
    for (const locale of ["fr", "ar"] as const) {
      const untranslated = Object.keys(messages.en.text).filter((key) =>
        messages[locale].text[key] === messages.en.text[key] && !(locale === "fr" && sharedFrenchTerms.has(key)),
      );
      expect(untranslated, `${locale} untranslated catalog entries`).toEqual([]);
    }
  });

  it("registers every literal translation key used by application components", () => {
    const source = readApplicationSource(path.join(process.cwd(), "src", "app")).join("\n");
    const usedKeys = new Set<string>();
    for (const match of source.matchAll(/\bt\("([^"]+)"\)|\btranslate\(locale,\s*"([^"]+)"\)/gu)) {
      usedKeys.add(match[1] ?? match[2]);
    }
    const missing = [...usedKeys].filter((key) => !(key in messages.en.text));
    expect(missing.sort()).toEqual([]);
  });

  it("registers validation and server-action messages for every locale", () => {
    const files = [
      "src/app/appointments/actions.ts",
      "src/app/patients/actions.ts",
      "src/app/waiting-room/actions.ts",
      "src/lib/appointment-domain.ts",
      "src/lib/patient-domain.ts",
    ];
    const messagesInSource = new Set(files.flatMap((file) =>
      [...readFileSync(path.join(process.cwd(), file), "utf8").matchAll(/"([^"\n]{8,}[.!?])"/gu)].map((match) => match[1]),
    ));
    const missing = [...messagesInSource].filter((message) => !(message in messages.en.text));
    expect(missing.sort()).toEqual([]);
  });

  it("falls back to readable English for missing keys and returns the key for unknown text", () => {
    expect(translate("fr", "Dashboard")).toBe("Tableau de bord");
    expect(translate("fr", "unregistered.catalog.key")).toBe("unregistered.catalog.key");
  });

  it("maps every appointment enum to a localized user-facing label", () => {
    const enums = ["SCHEDULED", "CONFIRMED", "WAITING", "IN_CONSULTATION", "COMPLETED", "CANCELLED", "NO_SHOW", "LEFT", "CONSULTATION", "FOLLOW_UP", "CHECK_UP", "EMERGENCY", "WALK_IN", "IN_PERSON"];
    for (const locale of SUPPORTED_LOCALES) {
      for (const value of enums) {
        expect(translateEnum(locale, value)).not.toBe(value);
        expect(translateEnum(locale, value)).not.toContain("_");
      }
      expect(translateEnum(locale, "UNRECOGNIZED_ENUM")).toBe(translate(locale, "Unknown"));
    }
  });

  it("keeps patient-entered values unchanged when passed through translation lookup", () => {
    const patientData = ["Élodie D’Ávila", "+216 20 123 456", "12 rue de la Santé", "Follow-up after surgery"];
    for (const locale of SUPPORTED_LOCALES) {
      expect(patientData.map((value) => translate(locale, value))).toEqual(patientData);
    }
  });

  it("uses Tunisia locale formats, clinic timezone, and Western digits", () => {
    expect(getIntlLocale("fr")).toBe("fr-TN");
    expect(formatNumber("ar", 1234)).toContain("1");
    expect(formatNumber("ar", 1234)).toContain("234");
    for (const locale of SUPPORTED_LOCALES) {
      expect(formatNumber(locale, 1234.5)).not.toMatch(/[٠-٩]/u);
      expect(formatDateTime(locale, new Date("2026-01-01T00:00:00.000Z"), { year: "numeric" })).toMatch(/2026/u);
    }
    expect(formatDateTime("en", new Date("2026-01-01T00:00:00.000Z"), { hour: "2-digit", minute: "2-digit" })).toBe("01:00 AM");
    expect(formatDateOfBirth("fr", "1990-04-05")).toContain("1990");
    expect(formatDateOfBirth("ar", "1990-04-05")).toContain("1990");
  });

  it("leaves invalid and absent date-of-birth input unchanged", () => {
    expect(formatDateOfBirth("en", "not-a-date")).toBe("not-a-date");
    expect(formatDateOfBirth("en", null)).toBe("");
  });
});
