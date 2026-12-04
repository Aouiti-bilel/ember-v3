import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const checks = {
    nodeEnvProduction: process.env.NODE_ENV === "production",
    vercelEnabled: process.env.VERCEL === "1",
    previewEnvironment: process.env.VERCEL_ENV === "preview",
    expectedProject: process.env.VERCEL_PROJECT_ID === "prj_nuMevJ9azbkL9nuNp3hmnaaaWhNo",
    expectedBranch: process.env.VERCEL_GIT_COMMIT_REF === "preview",
  };

  return NextResponse.json({ checks, allPassed: Object.values(checks).every(Boolean) }, {
    headers: { "cache-control": "no-store" },
  });
}
