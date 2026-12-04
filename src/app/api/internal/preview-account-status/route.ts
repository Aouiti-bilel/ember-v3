import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const previewRuntime = process.env.NODE_ENV === "production"
    && process.env.VERCEL === "1"
    && process.env.VERCEL_ENV === "preview"
    && process.env.VERCEL_PROJECT_ID === "prj_nuMevJ9azbkL9nuNp3hmnaaaWhNo"
    && process.env.VERCEL_GIT_COMMIT_REF === "preview";
  if (!previewRuntime) return NextResponse.json({ error: "Unavailable" }, { status: 404 });

  try {
    const [targetUser, userCount, accountCount, sessionCount] = await Promise.all([
      prisma.user.findUnique({ where: { email: "preview@cabinet.ember" }, select: { id: true } }),
      prisma.user.count(),
      prisma.account.count(),
      prisma.session.count(),
    ]);
    return NextResponse.json({
      targetAccountExists: Boolean(targetUser),
      userCount,
      accountCount,
      sessionCount,
    }, { headers: { "cache-control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Preview account status unavailable" }, { status: 500 });
  }
}
