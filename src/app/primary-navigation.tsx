"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Icon } from "./dashboard-icon";
import { TopNavbar } from "./top-navbar";
import { CustomizerPanel } from "./customizer-panel";
import { useLocale } from "@/i18n/locale-provider";
import { translate } from "@/i18n/messages";
import { authClient } from "@/lib/auth-client";

const primaryItems = [
  { href: "/dashboard", label: "Dashboard", icon: "dashboard" },
  { href: "/appointments", label: "Appointments", icon: "calendar" },
  { href: "/patients", label: "Patients", icon: "people" },
  { href: "/calendar", label: "Calendar", icon: "calendar" },
  { href: "/clinic-hours", label: "Clinic Hours", icon: "clock" },
  { href: "/waiting-room", label: "Waiting Room", icon: "clock" },
] as const;

function isActiveRoute(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === "/dashboard";
  if (href === "/appointments") return pathname === "/appointments" || pathname.startsWith("/appointments/");
  if (href === "/calendar") return pathname === "/calendar";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function currentPageContext(pathname: string) {
  if (pathname === "/dashboard") return "Dashboard";
  if (pathname === "/calendar") return "Calendar";
  if (pathname === "/appointments") return "Appointments";
  if (pathname === "/appointments/new") return "New appointment";
  if (pathname.startsWith("/appointments/") && pathname.endsWith("/edit")) return "Edit appointment";
  if (pathname.startsWith("/appointments/")) return "Appointment";
  if (pathname === "/patients") return "Patients";
  if (pathname === "/patients/new") return "Add patient";
  if (pathname.startsWith("/patients/") && pathname.endsWith("/edit")) return "Edit patient";
  if (pathname.startsWith("/patients/")) return "Patient record";
  if (pathname === "/waiting-room") return "Waiting Room";
  if (pathname === "/clinic-hours") return "Clinic settings";
  if (pathname === "/sign-in") return "Sign in";
  return "Ember";
}

export function PrimaryNavigation({ children }: { children: ReactNode }) {
  const { locale } = useLocale();
  const { data: session } = authClient.useSession();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const customizerButtonRef = useRef<HTMLButtonElement>(null);
  const sidebarCustomizerButtonRef = useRef<HTMLButtonElement>(null);
  const customizerReturnFocusRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!mobileOpen) return;

    const previousHtmlOverflow = document.documentElement.style.overflow;
    const previousBodyOverflow = document.body.style.overflow;
    const menuButton = menuButtonRef.current;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setMobileOpen(false);
        return;
      }
      if (event.key !== "Tab" || !drawerRef.current) return;

      const focusable = Array.from(drawerRef.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])"));
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && (document.activeElement === first || !drawerRef.current.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !drawerRef.current.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    }
    function handleHistoryNavigation() {
      setMobileOpen(false);
    }

    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("popstate", handleHistoryNavigation);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("popstate", handleHistoryNavigation);
      document.documentElement.style.overflow = previousHtmlOverflow;
      document.body.style.overflow = previousBodyOverflow;
      menuButton?.focus();
    };
  }, [mobileOpen]);

  function closeAfterNavigation() {
    setMobileOpen(false);
  }

  function renderNavigation(className: string) {
    return (
      <>
        <nav className={`app-navigation ${className}`} aria-label={translate(locale, "Primary navigation")}>
          <p className="app-navigation-label">{translate(locale, "WORKSPACE")}</p>
          <ul>
            {primaryItems.map((item) => {
              const active = isActiveRoute(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link className={`app-navigation-link${active ? " app-navigation-link-active" : ""}`} href={item.href} aria-label={translate(locale, item.label)} aria-current={active ? "page" : undefined} title={translate(locale, item.label)} data-tooltip={translate(locale, item.label)} onClick={closeAfterNavigation}>
                    <Icon name={item.icon} className="app-navigation-icon" />
                    <span>{translate(locale, item.label)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <nav className="app-navigation app-navigation-settings" aria-label={translate(locale, "Clinic settings")}>
          <p className="app-navigation-label">{translate(locale, "CLINIC")}</p>
          <ul>
            <li>
              <Link className={`app-navigation-link${isActiveRoute(pathname, "/clinic-hours") ? " app-navigation-link-active" : ""}`} href="/clinic-hours" aria-label={translate(locale, "Working hours")} aria-current={isActiveRoute(pathname, "/clinic-hours") ? "page" : undefined} title={translate(locale, "Working hours")} data-tooltip={translate(locale, "Working hours")} onClick={closeAfterNavigation}>
                <Icon name="settings" className="app-navigation-icon" />
                <span>{translate(locale, "Working hours")}</span>
              </Link>
            </li>
          </ul>
        </nav>
      </>
    );
  }

  return (
    <>
      <aside className="app-sidebar" aria-label={translate(locale, "Ember application sidebar")}>
        <Link className="app-brand" href="/dashboard" aria-label={translate(locale, "Ember dashboard")}>
          <span className="app-brand-mark" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none"><path d="M5 26C8 13 15 6 27 5c-1 12-8 20-22 21Z" fill="currentColor"/><path d="M7 25 24 9M10 19l-1-7m8 1 5 1" stroke="#244a3b" strokeWidth="1.2" strokeLinecap="round"/></svg></span>
          <span className="app-brand-name">ember</span>
        </Link>
        {renderNavigation("app-navigation-desktop")}
        <div className="sidebar-bottom">
          <button className="sidebar-customize" type="button" ref={sidebarCustomizerButtonRef} onClick={() => { customizerReturnFocusRef.current = sidebarCustomizerButtonRef.current; setCustomizerOpen(true); }}>
            <Icon name="sparkle" /><span>{translate(locale, "Customize Your Dashboard")}</span><Icon name="chevron" />
          </button>
          <div className="sidebar-profile" aria-label={translate(locale, "Doctor profile")}>
            <span className="sidebar-avatar" aria-hidden="true">{session?.user.name?.trim().slice(0, 1).toLocaleUpperCase() || "•"}</span>
            <span><strong>{session?.user.name || translate(locale, "Doctor")}</strong><small>{translate(locale, "Doctor")}</small></span>
          </div>
        </div>
      </aside>
      <div className={`app-main${pathname === "/dashboard" ? " app-main-dashboard" : ""}`} id="main-content" tabIndex={-1}>
        <TopNavbar currentPage={currentPageContext(pathname)} clinicSettingsActive={pathname === "/clinic-hours"} onOpenMenu={() => setMobileOpen(true)} menuButtonRef={menuButtonRef} menuExpanded={mobileOpen} onOpenCustomizer={() => setCustomizerOpen(true)} customizerButtonRef={customizerButtonRef} customizerExpanded={customizerOpen} />
        {children}
      </div>
      {mobileOpen && (
        <div className="mobile-drawer-layer">
          <button className="mobile-drawer-backdrop" type="button" aria-hidden="true" tabIndex={-1} onClick={() => setMobileOpen(false)} />
          <aside className="mobile-navigation-drawer" id="mobile-navigation-drawer" ref={drawerRef} role="dialog" aria-modal="true" aria-labelledby="mobile-drawer-title">
            <header className="mobile-drawer-header">
              <Link className="app-brand" href="/dashboard" aria-label={translate(locale, "Ember dashboard")} onClick={closeAfterNavigation}>
                <span className="app-brand-mark" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none"><path d="M5 26C8 13 15 6 27 5c-1 12-8 20-22 21Z" fill="currentColor"/><path d="M7 25 24 9M10 19l-1-7m8 1 5 1" stroke="#244a3b" strokeWidth="1.2" strokeLinecap="round"/></svg></span>
                <span className="app-brand-name">ember</span>
              </Link>
              <button className="mobile-drawer-close" type="button" ref={closeButtonRef} aria-label={translate(locale, "Close navigation menu")} onClick={() => setMobileOpen(false)}>
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg>
              </button>
            </header>
            <h2 id="mobile-drawer-title" className="mobile-drawer-title">{translate(locale, "Navigation")}</h2>
            <div className="mobile-drawer-navigation">
              {renderNavigation("app-navigation-mobile")}
              <button className="mobile-drawer-customize" type="button" onClick={() => { customizerReturnFocusRef.current = menuButtonRef.current; setMobileOpen(false); setCustomizerOpen(true); }}>
                <Icon name="sparkle" /><span>{translate(locale, "Customize Your Dashboard")}</span>
              </button>
            </div>
          </aside>
        </div>
      )}
      {customizerOpen && <CustomizerPanel open onClose={() => setCustomizerOpen(false)} returnFocusRef={pathname === "/dashboard" ? customizerReturnFocusRef : customizerButtonRef} />}
    </>
  );
}
