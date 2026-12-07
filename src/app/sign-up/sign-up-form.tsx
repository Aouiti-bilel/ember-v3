"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useLocale } from "@/i18n/locale-provider";
import { translate } from "@/i18n/messages";
import { authClient } from "@/lib/auth-client";

export function SignUpForm() {
  const { locale } = useLocale();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState("");
  const t = (key: string) => translate(locale, key);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback("");

    const form = event.currentTarget;
    const values = new FormData(form);
    const name = String(values.get("name") ?? "").trim();
    const email = String(values.get("email") ?? "").trim().toLowerCase();
    const password = String(values.get("password") ?? "");
    const passwordConfirmation = String(values.get("passwordConfirmation") ?? "");

    if (!name || !email || !password || !passwordConfirmation) {
      setFeedback(t("Complete all fields to create your account."));
      return;
    }
    if (password !== passwordConfirmation) {
      setFeedback(t("Password confirmation does not match."));
      return;
    }

    setPending(true);
    try {
      const result = await authClient.signUp.email({ name, email, password, callbackURL: "/dashboard" });
      if (result.error) {
        if (result.error.status === 429) {
          setFeedback(t("Too many registration attempts. Wait a moment and try again."));
        } else if (result.error.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL") {
          setFeedback(t("This email is already registered. Sign in instead."));
        } else {
          setFeedback(t("We couldn't create your account. Check the details and try again."));
        }
        return;
      }

      form.reset();
      router.replace("/dashboard");
      router.refresh();
    } catch {
      setFeedback(t("Sign-up is temporarily unavailable. Please try again."));
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="sign-in-form" onSubmit={handleSubmit} aria-busy={pending}>
      <label htmlFor="sign-up-name">{t("Full name")}</label>
      <input id="sign-up-name" name="name" type="text" autoComplete="name" required maxLength={160} />

      <label htmlFor="sign-up-email">{t("Email")}</label>
      <input id="sign-up-email" name="email" type="email" dir="ltr" autoComplete="email" inputMode="email" required maxLength={254} />

      <label htmlFor="sign-up-password">{t("Password")}</label>
      <input id="sign-up-password" name="password" type="password" dir="ltr" autoComplete="new-password" required minLength={12} maxLength={128} />

      <label htmlFor="sign-up-password-confirmation">{t("Confirm password")}</label>
      <input id="sign-up-password-confirmation" name="passwordConfirmation" type="password" dir="ltr" autoComplete="new-password" required minLength={12} maxLength={128} />

      {feedback && <p className="sign-in-error" role="alert">{feedback}</p>}

      <button className="button sign-in-submit" type="submit" disabled={pending}>
        {pending ? t("Creating account…") : t("Create account")}
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
      </button>
      <p className="sign-in-access-note">{t("Already have an account?")} <Link href="/sign-in">{t("Sign in")}</Link></p>
    </form>
  );
}
