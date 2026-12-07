import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getRequestLocale } from "@/i18n/server";
import { translate } from "@/i18n/messages";
import { getRequestSession } from "@/lib/auth-server";
import { SignUpScreen } from "./sign-up-screen";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  return {
    title: `${translate(locale, "Create account")} | Ember`,
    description: translate(locale, "Create your Ember account."),
  };
}

export default async function SignUpPage() {
  if (await getRequestSession()) redirect("/dashboard");
  return <SignUpScreen />;
}
