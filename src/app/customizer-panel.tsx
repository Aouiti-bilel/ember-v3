"use client";

import { useEffect, useRef } from "react";
import type { RefObject } from "react";
import { useCustomizer } from "./customizer-provider";
import type { ThemePreference } from "./customizer-settings";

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
            <p className="customizer-eyebrow">YOUR WORKSPACE</p>
            <h2 id="customizer-title">Customize Ember</h2>
            <p className="customizer-intro">Make the clinic workspace feel right for you.</p>
          </div>
          <button className="customizer-close" type="button" aria-label="Close Customizer" onClick={closePanel}>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg>
          </button>
        </header>

        <div className="customizer-content">
          <fieldset className="customizer-section">
            <legend>Theme</legend>
            <p className="customizer-help">Choose a theme or follow your device setting.</p>
            <div className="theme-options">
              {themeOptions.map((option) => (
                <label className={`theme-option${settings.theme === option.value ? " theme-option-selected" : ""}`} key={option.value}>
                  <input type="radio" name="theme" value={option.value} checked={settings.theme === option.value} onChange={() => setTheme(option.value)} />
                  <span className="theme-preview" aria-hidden="true"><span /><span /><span /></span>
                  <span className="theme-option-copy"><strong>{option.label}</strong><small>{option.description}</small></span>
                  <span className="customizer-radio-indicator" aria-hidden="true" />
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="customizer-section">
            <legend>Accent color</legend>
            <p className="customizer-help">Your workspace accent color.</p>
            <div className="accent-choice" aria-label="Accent color">
              <span className="accent-swatch" aria-hidden="true" />
              <span><strong>Teal</strong><small>Selected</small></span>
              <span className="accent-check" aria-label="Teal selected">✓</span>
            </div>
          </fieldset>

          <fieldset className="customizer-section">
            <legend>Density</legend>
            <p className="customizer-help">Spacing across the workspace.</p>
            <div className="preference-summary"><span className="density-preview" aria-hidden="true"><i /><i /><i /></span><span><strong>Spacious</strong><small>Comfortable breathing room</small></span><span className="summary-check" aria-label="Spacious selected">✓</span></div>
          </fieldset>

          <fieldset className="customizer-section">
            <legend>Layout</legend>
            <p className="customizer-help">Choose the content width used on pages.</p>
            <div className="layout-options" role="group" aria-label="Content width">
              <button type="button" className={`layout-option${settings.contentWidth === "standard" ? " layout-option-selected" : ""}`} aria-pressed={settings.contentWidth === "standard"} onClick={() => setContentWidth("standard")}>
                <span className="layout-preview layout-preview-standard" aria-hidden="true"><i /></span><span>Standard</span>
              </button>
              <button type="button" className={`layout-option${settings.contentWidth === "wide" ? " layout-option-selected" : ""}`} aria-pressed={settings.contentWidth === "wide"} onClick={() => setContentWidth("wide")}>
                <span className="layout-preview layout-preview-wide" aria-hidden="true"><i /></span><span>Wide</span>
              </button>
            </div>
          </fieldset>
        </div>
        <footer className="customizer-footer"><span className="customizer-footer-dot" />Preferences save automatically in this browser.</footer>
      </section>
    </dialog>
  );
}
