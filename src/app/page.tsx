import { Dashboard } from "./dashboard";
import { requireAuthenticatedSession } from "@/lib/auth-server";

export const dynamic = "force-dynamic";

export default async function Home() {
  await requireAuthenticatedSession();
  return <Dashboard />;
}
