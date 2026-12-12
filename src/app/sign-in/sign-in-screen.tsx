"use client";

import { SUPPORTED_LOCALES } from "@/i18n/config";
import { useLocale } from "@/i18n/locale-provider";
import { translate } from "@/i18n/messages";
import type { Locale } from "@/i18n/types";
import Link from "next/link";
import { SignInForm } from "./sign-in-form";
import { EmberMark, EmberWordmark } from "../ember-mark";

export function SignInScreen() {
  const { locale, messages, setLocale } = useLocale();
  const t = (key: string) => translate(locale, key);

  return (
    <main className="sign-in-page">
      <section className="sign-in-card" aria-labelledby="sign-in-title">
        <div className="sign-in-card-topline">
          <Link className="sign-in-brand" href="/" aria-label={t("Ember dashboard")}>
            <span className="sign-in-brand-mark"><EmberMark size={34} /></span>
            <span className="sign-in-brand-lockup"><EmberWordmark className="sign-in-brand-word" /><small dir="ltr">Healthcare, simplified.</small></span>
          </Link>
          <label className="sign-in-language">
            <span className="sr-only">{messages.language.label}</span>
            <select aria-label={messages.language.label} value={locale} onChange={(event) => setLocale(event.currentTarget.value as Locale)}>
              {SUPPORTED_LOCALES.map((option) => <option key={option} value={option}>{messages.language.options[option]}</option>)}
            </select>
          </label>
        </div>

        <div className="sign-in-intro">
          <span className="sign-in-eyebrow">{t("SHARED CABINET ACCESS")}</span>
          <h1 id="sign-in-title">{t("Sign in to Ember")}</h1>
          <p>{t("Use your shared cabinet credentials to continue.")}</p>
        </div>

        <SignInForm />

        <div className="sign-in-security-note">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3 19 6v5c0 4.6-2.8 8-7 10-4.2-2-7-5.4-7-10V6l7-3Z" /><path d="m9 12 2 2 4-4" /></svg>
          <span>{t("Your session is validated securely and expires automatically.")}</span>
        </div>
      </section>

      <aside className="sign-in-identity" aria-hidden="true">
        <div className="sign-in-identity-orbit sign-in-identity-orbit-outer" />
        <div className="sign-in-identity-orbit sign-in-identity-orbit-inner" />
        <div className="sign-in-identity-emblem"><EmberMark size={74} /></div>
        <div className="sign-in-identity-caption"><span className="sign-in-identity-dot" />{t("A calm, connected clinic workspace")}</div>
      </aside>
    </main>
  );
}
