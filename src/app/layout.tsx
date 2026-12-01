import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";
import { AppShell } from "./app-shell";
import { CUSTOMIZER_BOOTSTRAP_SCRIPT } from "./customizer-settings";
import { getTextDirection } from "@/i18n/config";
import { getRequestLocale } from "@/i18n/server";
import { translate } from "@/i18n/messages";
import { headers } from "next/headers";
import { requireAuthenticatedSession } from "@/lib/auth-server";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  return {
    title: translate(locale, "Ember | Clinic dashboard"),
    description: translate(locale, "A focused view of today's clinic schedule and waiting room."),
  };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = await getRequestLocale();
  const requestPath = (await headers()).get("x-ember-auth-path");
  if (requestPath !== "/sign-in") await requireAuthenticatedSession();

  return (
    <html lang={locale} dir={getTextDirection(locale)} data-scroll-behavior="smooth" suppressHydrationWarning>
      <body>
        <AppShell locale={locale}>{children}</AppShell>
        <Script id="ember-customizer-bootstrap" strategy="beforeInteractive" dangerouslySetInnerHTML={{ __html: CUSTOMIZER_BOOTSTRAP_SCRIPT }} />
      </body>
    </html>
  );
}
