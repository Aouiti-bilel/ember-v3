"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLocale } from "@/i18n/locale-provider";
import { translate } from "@/i18n/messages";
import { authClient } from "@/lib/auth-client";

export function AuthSessionControl({ compactProfile = false }: { compactProfile?: boolean }) {
  const { locale } = useLocale();
  const router = useRouter();
  const { data: session, isPending, error, refetch } = authClient.useSession();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState(false);
  const t = (key: string) => translate(locale, key);

  async function handleSignOut() {
    setSigningOut(true);
    setSignOutError(false);
    try {
      const result = await authClient.signOut();
      if (result.error) {
        setSignOutError(true);
        return;
      }
      router.refresh();
    } catch {
      setSignOutError(true);
    } finally {
      setSigningOut(false);
    }
  }

  if (isPending) {
    return <span className="auth-session-loading" role="status">{t("Checking session…")}</span>;
  }

  if (error) {
    return (
      <div className="auth-session-problem" role="status">
        <span>{t("Session status could not be checked.")}</span>
        <button className="auth-session-retry" type="button" onClick={() => void refetch()}>{t("Retry")}</button>
      </div>
    );
  }

  if (!session) {
    return (
      <Link className="topbar-action topbar-auth-action" href="/sign-in" aria-label={t("Sign in")} title={t("Sign in")}>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" /></svg>
        <span>{t("Sign in")}</span>
      </Link>
    );
  }

  if (compactProfile) {
    const displayName = session.user.name || session.user.email;
    return (
      <details className="doctor-profile-dropdown">
        <summary className="doctor-profile-trigger" aria-label={`${t("Doctor profile")}: ${displayName}`} title={displayName}>
          <span className="doctor-profile-avatar" aria-hidden="true">{displayName.trim().slice(0, 1).toLocaleUpperCase()}</span>
          <span className="doctor-profile-name">{displayName}</span>
        </summary>
        <div className="doctor-profile-menu">
          <strong>{displayName}</strong>
          <small dir="ltr">{session.user.email}</small>
          <button className="doctor-profile-signout" type="button" onClick={handleSignOut} disabled={signingOut}>
            {signingOut ? t("Signing out…") : t("Sign out")}
          </button>
          {signOutError && <span className="auth-sign-out-error" role="alert">{t("Could not sign out. Please try again.")}</span>}
        </div>
      </details>
    );
  }

  return (
    <div className="auth-session-control">
      <span className="auth-session-email" title={session.user.email} dir="ltr">{session.user.email}</span>
      <button className="topbar-action topbar-auth-action" type="button" onClick={handleSignOut} disabled={signingOut} aria-label={signingOut ? t("Signing out…") : t("Sign out")} title={signingOut ? t("Signing out…") : t("Sign out")}>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14 17l5-5-5-5M19 12H7" /><path d="M12 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h6" /></svg>
        <span>{signingOut ? t("Signing out…") : t("Sign out")}</span>
      </button>
      {signOutError && <span className="auth-sign-out-error" role="alert">{t("Could not sign out. Please try again.")}</span>}
    </div>
  );
}
