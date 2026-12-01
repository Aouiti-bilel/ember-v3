import { redirect } from "next/navigation";
import { requireAuthenticatedSession } from "@/lib/auth-server";

export default async function AppointmentsPage() {
  await requireAuthenticatedSession();
  redirect("/calendar");
}
