import type { ReactNode } from "react";
import { PrimaryNavigation } from "./primary-navigation";
import { CustomizerProvider } from "./customizer-provider";
import { LocaleProvider } from "@/i18n/locale-provider";
import type { Locale } from "@/i18n/types";
import { LocalizedSkipLink } from "./localized-skip-link";

export function AppShell({ children, locale }: { children: ReactNode; locale: Locale }) {
  return (
    <div className="app-shell">
      <LocaleProvider initialLocale={locale}>
        <LocalizedSkipLink />
        <CustomizerProvider>
          <PrimaryNavigation>{children}</PrimaryNavigation>
        </CustomizerProvider>
      </LocaleProvider>
    </div>
  );
}
