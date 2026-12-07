import type { Metadata } from "next";
import { getRequestLocale } from "@/i18n/server";
import { landingMessages } from "@/i18n/messages/landing";
import { LandingPage } from "./landing-page";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  const copy = landingMessages[locale];
  return {
    title: copy.metaTitle,
    description: copy.metaDescription,
  };
}

export default async function Home() {
  const locale = await getRequestLocale();
  return <LandingPage copy={landingMessages[locale]} />;
}
