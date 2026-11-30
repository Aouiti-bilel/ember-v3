import { describe, expect, it } from "vitest";
import { DEFAULT_CUSTOMIZER_SETTINGS, parseCustomizerSettings } from "./customizer-settings";

describe("parseCustomizerSettings", () => {
  it("uses system theme and spacious standard defaults for missing or invalid data", () => {
    expect(parseCustomizerSettings(null)).toEqual(DEFAULT_CUSTOMIZER_SETTINGS);
    expect(parseCustomizerSettings({ theme: "ultraviolet", accent: "pink", density: "compact", contentWidth: "huge" })).toEqual(DEFAULT_CUSTOMIZER_SETTINGS);
  });

  it("preserves supported preferences and keeps accent and density within approved options", () => {
    expect(parseCustomizerSettings({ theme: "dark", accent: "rose", density: "compact", contentWidth: "wide" })).toEqual({
      theme: "dark",
      accent: "teal",
      density: "spacious",
      contentWidth: "wide",
    });
  });
});
