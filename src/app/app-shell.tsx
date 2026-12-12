"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { PrimaryNavigation } from "./primary-navigation";
import { CustomizerProvider } from "./customizer-provider";
import { LocaleProvider } from "@/i18n/locale-provider";
import type { Locale } from "@/i18n/types";
import { LocalizedSkipLink } from "./localized-skip-link";

export function AppShell({ children, locale }: { children: ReactNode; locale: Locale }) {
  const pathname = usePathname();
  const isPublicLanding = pathname === "/";
  const isAuthenticationPage = pathname === "/sign-in" || pathname === "/sign-up";
  return (
    <div className={isPublicLanding ? "public-site-shell" : isAuthenticationPage ? "auth-site-shell" : `app-shell${pathname === "/dashboard" ? " app-shell-dashboard" : ""}`}>
      <LocaleProvider initialLocale={locale}>
        <LocalizedSkipLink />
        {isPublicLanding || isAuthenticationPage ? children : <CustomizerProvider><PrimaryNavigation>{children}</PrimaryNavigation></CustomizerProvider>}
      </LocaleProvider>
    </div>
  );
}
