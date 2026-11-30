"use client";

import { useEffect, useRef } from "react";
import type { RefObject } from "react";
import { useCustomizer } from "./customizer-provider";
import type { ThemePreference } from "./customizer-settings";
import { useLocale } from "@/i18n/locale-provider";
import { SUPPORTED_LOCALES } from "@/i18n/config";
import type { Locale } from "@/i18n/types";
import { translate } from "@/i18n/messages";

type CustomizerPanelProps = {
  open: boolean;
  onClose: () => void;
  returnFocusRef: RefObject<HTMLButtonElement | null>;
};

const themeOptions: { value: ThemePreference; label: string; description: string }[] = [
  { value: "system", label: "System", description: "Follow this device" },
  { value: "light", label: "Light", description: "Bright and clear" },
  { value: "dark", label: "Dark", description: "Easy on the eyes" },
];

export function CustomizerPanel({ open, onClose, returnFocusRef }: CustomizerPanelProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { settings, setTheme, setContentWidth } = useCustomizer();
  const { locale, messages, setLocale } = useLocale();
  const t = (key: string) => translate(locale, key);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function closePanel() {
    const dialog = dialogRef.current;
    if (dialog?.open) dialog.close();
    onClose();
    requestAnimationFrame(() => returnFocusRef.current?.focus());
  }

  return (
    <dialog
      ref={dialogRef}
      className="customizer-dialog"
      aria-labelledby="customizer-title"
      onCancel={(event) => {
        event.preventDefault();
        closePanel();
      }}
      onClose={() => {
        onClose();
        requestAnimationFrame(() => returnFocusRef.current?.focus());
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) closePanel();
      }}
    >
      <section className="customizer-panel">
        <header className="customizer-header">
          <div>
            <p className="customizer-eyebrow">{t("YOUR WORKSPACE")}</p>
            <h2 id="customizer-title">{t("Customize Ember")}</h2>
            <p className="customizer-intro">{t("Make the clinic workspace feel right for you.")}</p>
          </div>
          <button className="customizer-close" type="button" aria-label={t("Close Customizer")} onClick={closePanel}>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg>
          </button>
        </header>

        <div className="customizer-content">
          <fieldset className="customizer-section">
            <legend>{messages.language.label}</legend>
            <label className="language-preference">
              <span className="sr-only">{messages.language.label}</span>
              <select id="workspace-language" aria-label={messages.language.label} value={locale} onChange={(event) => setLocale(event.currentTarget.value as Locale)}>
                {SUPPORTED_LOCALES.map((option) => <option value={option} key={option}>{messages.language.options[option]}</option>)}
              </select>
            </label>
          </fieldset>

          <fieldset className="customizer-section">
            <legend>{t("Theme")}</legend>
            <p className="customizer-help">{t("Choose a theme or follow your device setting.")}</p>
            <div className="theme-options">
              {themeOptions.map((option) => (
                <label className={`theme-option${settings.theme === option.value ? " theme-option-selected" : ""}`} key={option.value}>
                  <input type="radio" name="theme" value={option.value} checked={settings.theme === option.value} onChange={() => setTheme(option.value)} />
                  <span className="theme-preview" aria-hidden="true"><span /><span /><span /></span>
                  <span className="theme-option-copy"><strong>{t(option.label)}</strong><small>{t(option.description)}</small></span>
                  <span className="customizer-radio-indicator" aria-hidden="true" />
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="customizer-section">
            <legend>{t("Accent color")}</legend>
            <p className="customizer-help">{t("Your workspace accent color.")}</p>
            <div className="accent-choice" aria-label={t("Accent color")}>
              <span className="accent-swatch" aria-hidden="true" />
              <span><strong>{t("Teal")}</strong><small>{t("Selected")}</small></span>
              <span className="accent-check" aria-label={`${t("Teal")} ${t("Selected")}`}>✓</span>
            </div>
          </fieldset>

          <fieldset className="customizer-section">
            <legend>{t("Density")}</legend>
            <p className="customizer-help">{t("Spacing across the workspace.")}</p>
            <div className="preference-summary"><span className="density-preview" aria-hidden="true"><i /><i /><i /></span><span><strong>{t("Spacious")}</strong><small>{t("Comfortable breathing room")}</small></span><span className="summary-check" aria-label={`${t("Spacious")} ${t("Selected")}`}>✓</span></div>
          </fieldset>

          <fieldset className="customizer-section">
            <legend>{t("Layout")}</legend>
            <p className="customizer-help">{t("Choose the content width used on pages.")}</p>
            <div className="layout-options" role="group" aria-label={t("Content width")}>
              <button type="button" className={`layout-option${settings.contentWidth === "standard" ? " layout-option-selected" : ""}`} aria-pressed={settings.contentWidth === "standard"} onClick={() => setContentWidth("standard")}>
                <span className="layout-preview layout-preview-standard" aria-hidden="true"><i /></span><span>{t("Standard")}</span>
              </button>
              <button type="button" className={`layout-option${settings.contentWidth === "wide" ? " layout-option-selected" : ""}`} aria-pressed={settings.contentWidth === "wide"} onClick={() => setContentWidth("wide")}>
                <span className="layout-preview layout-preview-wide" aria-hidden="true"><i /></span><span>{t("Wide")}</span>
              </button>
            </div>
          </fieldset>
        </div>
        <footer className="customizer-footer"><span className="customizer-footer-dot" />{t("Preferences save automatically in this browser.")}</footer>
      </section>
    </dialog>
  );
}
