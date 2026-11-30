"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { getTextDirection, LOCALE_COOKIE_MAX_AGE, LOCALE_COOKIE_NAME, resolveLocale } from "./config";
import { getMessages } from "./messages";
import type { Locale } from "./types";

type LocaleContextValue = {
  locale: Locale;
  messages: ReturnType<typeof getMessages>;
  setLocale: (locale: Locale) => void;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({ initialLocale, children }: { initialLocale: Locale; children: ReactNode }) {
  const [locale, setLocaleState] = useState(initialLocale);
  const router = useRouter();

  const setLocale = useCallback((value: Locale) => {
    const nextLocale = resolveLocale(value);
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${LOCALE_COOKIE_NAME}=${nextLocale}; Path=/; Max-Age=${LOCALE_COOKIE_MAX_AGE}; SameSite=Lax${secure}`;
    document.documentElement.lang = nextLocale;
    document.documentElement.dir = getTextDirection(nextLocale);
    setLocaleState(nextLocale);
    router.refresh();
  }, [router]);

  const contextValue = useMemo(() => ({ locale, messages: getMessages(locale), setLocale }), [locale, setLocale]);

  return <LocaleContext.Provider value={contextValue}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const context = useContext(LocaleContext);
  if (!context) throw new Error("useLocale must be used inside LocaleProvider");
  return context;
}
