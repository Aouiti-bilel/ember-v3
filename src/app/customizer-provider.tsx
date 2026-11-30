"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  CUSTOMIZER_STORAGE_KEY,
  DEFAULT_CUSTOMIZER_SETTINGS,
  parseCustomizerSettings,
} from "./customizer-settings";
import type { CustomizerSettings, ThemePreference } from "./customizer-settings";

type CustomizerContextValue = {
  settings: CustomizerSettings;
  setTheme: (theme: ThemePreference) => void;
  setContentWidth: (contentWidth: CustomizerSettings["contentWidth"]) => void;
};

const CustomizerContext = createContext<CustomizerContextValue | null>(null);

function applySettings(settings: CustomizerSettings, systemDark: boolean) {
  const root = document.documentElement;
  const resolvedTheme = settings.theme === "system" ? (systemDark ? "dark" : "light") : settings.theme;
  root.dataset.theme = resolvedTheme;
  root.dataset.themePreference = settings.theme;
  root.dataset.accent = settings.accent;
  root.dataset.density = settings.density;
  root.dataset.contentWidth = settings.contentWidth;
}

export function CustomizerProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState(() => {
    if (typeof window === "undefined") return DEFAULT_CUSTOMIZER_SETTINGS;
    try {
      return parseCustomizerSettings(JSON.parse(window.localStorage.getItem(CUSTOMIZER_STORAGE_KEY) || "null"));
    } catch {
      return DEFAULT_CUSTOMIZER_SETTINGS;
    }
  });
  const settingsRef = useRef(settings);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    applySettings(settingsRef.current, media.matches);
    const handleSystemThemeChange = (event: MediaQueryListEvent) => {
      if (settingsRef.current.theme === "system") applySettings(settingsRef.current, event.matches);
    };
    media.addEventListener("change", handleSystemThemeChange);
    return () => media.removeEventListener("change", handleSystemThemeChange);
  }, []);

  const updateSettings = useCallback((nextSettings: CustomizerSettings) => {
    settingsRef.current = nextSettings;
    setSettings(nextSettings);
    applySettings(nextSettings, window.matchMedia("(prefers-color-scheme: dark)").matches);
    try {
      window.localStorage.setItem(CUSTOMIZER_STORAGE_KEY, JSON.stringify(nextSettings));
    } catch {
      // The preference still applies for the current page when storage is unavailable.
    }
  }, []);

  const value = useMemo<CustomizerContextValue>(() => ({
    settings,
    setTheme: (theme) => updateSettings({ ...settings, theme }),
    setContentWidth: (contentWidth) => updateSettings({ ...settings, contentWidth }),
  }), [settings, updateSettings]);

  return <CustomizerContext.Provider value={value}>{children}</CustomizerContext.Provider>;
}

export function useCustomizer() {
  const context = useContext(CustomizerContext);
  if (!context) throw new Error("useCustomizer must be used inside CustomizerProvider");
  return context;
}
