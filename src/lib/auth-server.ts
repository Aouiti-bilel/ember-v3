import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/auth";

export async function getRequestSession() {
  return getAuth().api.getSession({ headers: await headers() });
}

export async function requireAuthenticatedSession() {
  const session = await getRequestSession();
  if (!session) redirect("/sign-in");
  return session;
}

export async function redirectAuthenticatedUserFromSignIn() {
  if (await getRequestSession()) redirect("/dashboard");
}
