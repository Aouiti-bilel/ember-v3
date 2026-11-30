import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";
import { AppShell } from "./app-shell";
import { CUSTOMIZER_BOOTSTRAP_SCRIPT } from "./customizer-settings";

export const metadata: Metadata = {
  title: "Ember | Clinic dashboard",
  description: "A focused view of today's clinic schedule and waiting room.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <body>
        <AppShell>{children}</AppShell>
        <Script id="ember-customizer-bootstrap" strategy="beforeInteractive" dangerouslySetInnerHTML={{ __html: CUSTOMIZER_BOOTSTRAP_SCRIPT }} />
      </body>
    </html>
  );
}
