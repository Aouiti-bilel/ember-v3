import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { runWithTransaction } from "@better-auth/core/context";
import { getPreviewProvisioningAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const email = "preview@cabinet.ember";
const deploymentProjectId = "prj_nuMevJ9azbkL9nuNp3hmnaaaWhNo";
const deploymentBranch = "preview";

function assertPreviewRuntime() {
  if (
    process.env.NODE_ENV !== "production" ||
    process.env.VERCEL !== "1" ||
    process.env.VERCEL_ENV !== "preview" ||
    process.env.VERCEL_PROJECT_ID !== deploymentProjectId ||
    process.env.VERCEL_GIT_COMMIT_REF !== deploymentBranch
  ) throw new Error("Unavailable");
}

function validSecret(provided: string, expected: string) {
  const a = createHash("sha256").update(provided).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

function sessionCookie(response: Response) {
  const cookies = response.headers.getSetCookie().map((value) => value.split(";", 1)[0]);
  const cookie = cookies.filter((value) => value.includes("session_token=")).join("; ");
  if (!cookie) throw new Error("Session verification failed");
  return cookie;
}

export async function POST(request: NextRequest) {
  try {
    assertPreviewRuntime();
    const expectedSecret = process.env.EMBER_PREVIEW_PROVISION_TOKEN;
    const authorization = request.headers.get("authorization") ?? "";
    const suppliedSecret = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (!expectedSecret || !suppliedSecret || !validSecret(suppliedSecret, expectedSecret)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { password } = await request.json();
    if (typeof password !== "string" || password.length < 12 || password.length > 128) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const auth = getPreviewProvisioningAuth();
    const context = await auth.$context;
    const markerId = `preview-provision-${createHash("sha256").update(suppliedSecret).digest("hex")}`;
    let alreadyExists = false;
    let preexistingSessions = 0;

    await runWithTransaction(context.adapter, async () => {
      const used = await prisma.verification.findUnique({ where: { id: markerId } });
      if (used) throw new Error("Token already used");
      await context.internalAdapter.createVerificationValue({
        id: markerId,
        identifier: "preview-cabinet-provisioning",
        value: "consumed",
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      });

      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        alreadyExists = true;
        return;
      }
      preexistingSessions = await prisma.session.count();
      const hash = await context.password.hash(password);
      const user = await context.internalAdapter.createUser(
        { name: "Ember Preview Cabinet", email, emailVerified: true },
        { method: "email-password" },
      );
      await context.internalAdapter.linkAccount({
        userId: user.id,
        providerId: "credential",
        accountId: user.id,
        password: hash,
      });
    });

    if (alreadyExists) {
      const [userCount, accountCount, sessionCount] = await Promise.all([
        prisma.user.count(), prisma.account.count(), prisma.session.count(),
      ]);
      return NextResponse.json({
        status: "already_exists_password_unchanged",
        userCount,
        accountCount,
        sessionCount,
      });
    }

    const baseURL = new URL(process.env.BETTER_AUTH_URL!).origin;
    const signIn = await auth.handler(new Request(`${baseURL}/api/auth/sign-in/email`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password, rememberMe: true }),
    }));
    if (!signIn.ok) throw new Error("Sign-in verification failed");
    const cookie = sessionCookie(signIn);
    const activeResponse = await auth.handler(new Request(`${baseURL}/api/auth/get-session`, { headers: { cookie } }));
    const active = await activeResponse.json();
    if (!active?.session?.id || active.user?.email !== email) throw new Error("Persisted session verification failed");
    const stored = await prisma.session.findUnique({ where: { id: active.session.id } });
    if (!stored || stored.expiresAt.getTime() <= Date.now()) throw new Error("Persisted session verification failed");

    const signOut = await auth.handler(new Request(`${baseURL}/api/auth/sign-out`, {
      method: "POST",
      headers: { cookie, origin: baseURL },
    }));
    const revoked = await prisma.session.findUnique({ where: { id: active.session.id } });
    if (!signOut.ok || revoked) throw new Error("Session revocation verification failed");

    const [users, accounts, sessions] = await Promise.all([
      prisma.user.count(), prisma.account.count(), prisma.session.count(),
    ]);
    return NextResponse.json({
      status: "created_and_verified",
      userCount: users,
      accountCount: accounts,
      sessionCount: sessions,
      preexistingSessionCount: preexistingSessions,
      sessionRevoked: true,
    });
  } catch {
    return NextResponse.json({ error: "Provisioning failed or runtime is not the authorized Preview deployment" }, { status: 500 });
  }
}
