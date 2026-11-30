import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ember | Clinic dashboard",
  description: "A focused view of today's clinic schedule and waiting room.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
