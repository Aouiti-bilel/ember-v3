import type { Metadata } from "next";
import { Dashboard } from "../dashboard";
import { requireAuthenticatedSession } from "@/lib/auth-server";
import { getRequestLocale } from "@/i18n/server";
import { translate } from "@/i18n/messages";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  return { title: translate(locale, "Ember | Clinic dashboard") };
}

export default async function DashboardPage() {
  await requireAuthenticatedSession();
  return <Dashboard />;
}
