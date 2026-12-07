"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useLocale } from "@/i18n/locale-provider";
import { translate } from "@/i18n/messages";
import { authClient } from "@/lib/auth-client";

export function SignInForm() {
  const { locale } = useLocale();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState("");
  const t = (key: string) => translate(locale, key);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback("");
    setPending(true);

    const form = event.currentTarget;
    const values = new FormData(form);
    const email = String(values.get("email") ?? "").trim();
    const password = String(values.get("password") ?? "");

    try {
      const result = await authClient.signIn.email({ email, password, rememberMe: true });
      if (result.error) {
        setFeedback(result.error.status === 429 ? t("Too many sign-in attempts. Wait a moment and try again.") : t("The email or password is incorrect."));
        return;
      }
      form.reset();
      router.replace("/dashboard");
      router.refresh();
    } catch {
      setFeedback(t("Sign-in is temporarily unavailable. Please try again."));
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="sign-in-form" onSubmit={handleSubmit} aria-busy={pending}>
      <label htmlFor="sign-in-email">{t("Email")}</label>
      <input id="sign-in-email" name="email" type="email" dir="ltr" autoComplete="username" inputMode="email" required maxLength={254} />

      <label htmlFor="sign-in-password">{t("Password")}</label>
      <input id="sign-in-password" name="password" type="password" dir="ltr" autoComplete="current-password" required minLength={12} maxLength={128} />

      {feedback && <p className="sign-in-error" role="alert">{feedback}</p>}

      <button className="button sign-in-submit" type="submit" disabled={pending}>
        {pending ? t("Signing in…") : t("Sign in")}
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
      </button>
      <p className="sign-in-access-note">{t("New to Ember?")} <Link href="/sign-up">{t("Create account")}</Link></p>
    </form>
  );
}
