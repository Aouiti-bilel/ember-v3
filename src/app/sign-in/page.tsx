import type { Metadata } from "next";
import { getRequestLocale } from "@/i18n/server";
import { translate } from "@/i18n/messages";
import { SignInScreen } from "./sign-in-screen";
import { redirectAuthenticatedUserFromSignIn } from "@/lib/auth-server";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  return {
    title: `${translate(locale, "Sign in")} | Ember`,
    description: translate(locale, "Use your shared cabinet credentials to continue."),
  };
}

export default async function SignInPage() {
  await redirectAuthenticatedUserFromSignIn();
  return <SignInScreen />;
}
