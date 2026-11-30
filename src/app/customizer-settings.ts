export type ThemePreference = "system" | "light" | "dark";
export type AccentPreference = "teal";
export type DensityPreference = "spacious";
export type ContentWidthPreference = "standard" | "wide";

export type CustomizerSettings = {
  theme: ThemePreference;
  accent: AccentPreference;
  density: DensityPreference;
  contentWidth: ContentWidthPreference;
};

export const CUSTOMIZER_STORAGE_KEY = "ember-v3-customizer-settings";

export const DEFAULT_CUSTOMIZER_SETTINGS: CustomizerSettings = {
  theme: "system",
  accent: "teal",
  density: "spacious",
  contentWidth: "standard",
};

export function parseCustomizerSettings(value: unknown): CustomizerSettings {
  if (!value || typeof value !== "object") return DEFAULT_CUSTOMIZER_SETTINGS;

  const candidate = value as Record<string, unknown>;
  return {
    theme: candidate.theme === "light" || candidate.theme === "dark" ? candidate.theme : "system",
    accent: "teal",
    density: "spacious",
    contentWidth: candidate.contentWidth === "wide" ? "wide" : "standard",
  };
}

export const CUSTOMIZER_BOOTSTRAP_SCRIPT = `(() => {
  const root = document.documentElement;
  let settings;
  try {
    settings = JSON.parse(localStorage.getItem("${CUSTOMIZER_STORAGE_KEY}") || "null");
  } catch {
    settings = null;
  }
  const theme = settings && ["system", "light", "dark"].includes(settings.theme) ? settings.theme : "system";
  const resolvedTheme = theme === "system" ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : theme;
  root.dataset.theme = resolvedTheme;
  root.dataset.themePreference = theme;
  root.dataset.accent = "teal";
  root.dataset.density = "spacious";
  root.dataset.contentWidth = settings && settings.contentWidth === "wide" ? "wide" : "standard";
})();`;
