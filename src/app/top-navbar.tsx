import type { RefObject } from "react";
import Link from "next/link";
import { Icon } from "./dashboard-icon";
import { AuthSessionControl } from "./auth-session-control";
import { useLocale } from "@/i18n/locale-provider";
import { translate } from "@/i18n/messages";

type TopNavbarProps = {
  currentPage: string;
  clinicSettingsActive: boolean;
  onOpenMenu: () => void;
  menuButtonRef: RefObject<HTMLButtonElement | null>;
  menuExpanded: boolean;
  onOpenCustomizer: () => void;
  customizerButtonRef: RefObject<HTMLButtonElement | null>;
  customizerExpanded: boolean;
};

export function TopNavbar({ currentPage, clinicSettingsActive, onOpenMenu, menuButtonRef, menuExpanded, onOpenCustomizer, customizerButtonRef, customizerExpanded }: TopNavbarProps) {
  const { locale } = useLocale();
  const isDashboard = currentPage === "Dashboard";
  return (
    <header className="app-topbar">
      <button className="mobile-menu-button" type="button" ref={menuButtonRef} aria-label={translate(locale, "Open navigation menu")} aria-haspopup="dialog" aria-expanded={menuExpanded} aria-controls="mobile-navigation-drawer" onClick={onOpenMenu}>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
      </button>
      <Link className="mobile-brand" href="/dashboard" aria-label={translate(locale, "Ember dashboard")}><span aria-hidden="true"><svg viewBox="0 0 32 32" fill="none"><path d="M5 26C8 13 15 6 27 5c-1 12-8 20-22 21Z" fill="currentColor"/><path d="M7 25 24 9M10 19l-1-7m8 1 5 1" stroke="#244a3b" strokeWidth="1.2" strokeLinecap="round"/></svg></span> Ember</Link>
      <div className="app-page-context" aria-label={translate(locale, "Current page")}>
        <span>{translate(locale, currentPage)}</span>
      </div>
      <div className="app-topbar-actions">
        {isDashboard ? <>
          <span className="topbar-notifications" role="img" aria-label={translate(locale, "Notifications")} title={translate(locale, "Notifications")}><Icon name="bell" /></span>
          <AuthSessionControl compactProfile />
        </> : <>
          <Link className={`topbar-action topbar-settings${clinicSettingsActive ? " topbar-action-active" : ""}`} href="/clinic-hours" aria-label={translate(locale, "Clinic settings")} aria-current={clinicSettingsActive ? "page" : undefined} title={translate(locale, "Clinic settings")}>
            <Icon name="settings" />
            <span>{translate(locale, "Clinic settings")}</span>
          </Link>
          <button className="topbar-action topbar-customizer" type="button" ref={customizerButtonRef} aria-haspopup="dialog" aria-expanded={customizerExpanded} aria-label={translate(locale, "Open Customizer")} title={translate(locale, "Open Customizer")} onClick={onOpenCustomizer}>
            <Icon name="sparkle" />
            <span>{translate(locale, "Customizer")}</span>
          </button>
          <span className="topbar-cabinet" aria-label={translate(locale, "Shared cabinet")}>
            <span className="topbar-cabinet-indicator" aria-hidden="true" />
            <span>{translate(locale, "Shared cabinet")}</span>
          </span>
          <AuthSessionControl />
        </>}
      </div>
    </header>
  );
}
