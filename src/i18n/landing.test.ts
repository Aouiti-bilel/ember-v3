import { describe, expect, it } from "vitest";
import { landingMessages } from "./messages/landing";

describe("landing page localization", () => {
  it("provides every landing string in English, French, and Arabic", () => {
    const keys = Object.keys(landingMessages.en).sort();
    for (const locale of ["fr", "ar"] as const) {
      expect(Object.keys(landingMessages[locale]).sort()).toEqual(keys);
      expect(Object.values(landingMessages[locale]).every((value) => value.trim().length > 0)).toBe(true);
    }
  });

  it("includes the connected ecosystem and requested onboarding steps", () => {
    for (const locale of ["en", "fr", "ar"] as const) {
      const copy = landingMessages[locale];
      expect(copy.websiteTitle).toBeTruthy();
      expect(copy.patientTitle).toBeTruthy();
      expect(copy.workspaceTitle).toBeTruthy();
      expect(copy.stepTwoTitle).toBeTruthy();
      expect(copy.stepThreeTitle).toBeTruthy();
      expect(copy.stepFourTitle).toBeTruthy();
    }
  });
});
