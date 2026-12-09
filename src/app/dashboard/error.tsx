"use client";

import { useEffect } from "react";
import { useLocale } from "@/i18n/locale-provider";
import { translate } from "@/i18n/messages";

export default function DashboardError({ error, retry }: { error: Error; retry: () => void }) {
  const { locale } = useLocale();
  useEffect(() => { console.error("Dashboard failed to load", error); }, [error]);
  return (
    <main className="dashboard-shell">
      <section className="dashboard-error" role="alert">
        <h1>{translate(locale, "Could not load dashboard")}</h1>
        <p>{translate(locale, "Please try again.")}</p>
        <button className="dashboard-error-retry" type="button" onClick={() => retry()}>{translate(locale, "Try again")}</button>
      </section>
    </main>
  );
}
