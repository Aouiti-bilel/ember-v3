import "server-only";

import { runWithTransaction } from "@better-auth/core/context";
import { timingSafeEqual } from "node:crypto";
import { getPreviewCredentialResetAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const targetEmail = "preview@cabinet.ember";
const tokenName = "EMBER_PREVIEW_CREDENTIAL_RESET_TOKEN";

function authorized(request: Request) {
  const configured = process.env[tokenName];
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!configured || !supplied) return false;
  const expectedBytes = Buffer.from(configured);
  const suppliedBytes = Buffer.from(supplied);
  return expectedBytes.length === suppliedBytes.length && timingSafeEqual(expectedBytes, suppliedBytes);
}

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!authorized(request)) return json({ error: "Unauthorized" }, 401);

  let password: unknown;
  try {
    ({ password } = await request.json());
  } catch {
    return json({ error: "Invalid request" }, 400);
  }
  if (typeof password !== "string" || password.length < 16 || password.length > 128) {
    return json({ error: "Password must be 16 to 128 characters" }, 400);
  }

  try {
    const auth = getPreviewCredentialResetAuth();
    const context = await auth.$context;
    const usersBefore = await prisma.user.count();
    const accountsBefore = await prisma.account.count();
    const sessionsBefore = await prisma.session.count();
    const users = await prisma.user.findMany({ where: { email: targetEmail }, select: { id: true, email: true } });
    if (users.length !== 1) return json({ error: "Expected exactly one existing target account" }, 409);

    const user = users[0];
    const credential = await context.internalAdapter.findCredentialAccount(user.id);
    if (!credential?.password) return json({ error: "Existing credential account was not found" }, 409);

    const newHash = await context.password.hash(password);
    await runWithTransaction(context.adapter, async () => {
      const currentUser = await prisma.user.findUnique({ where: { id: user.id }, select: { email: true } });
      const currentCredential = await context.internalAdapter.findCredentialAccount(user.id);
      if (currentUser?.email !== targetEmail || currentCredential?.id !== credential.id || currentCredential.password !== credential.password) {
        throw new Error("Target credential changed during reset");
      }
      await context.internalAdapter.deleteUserSessions(user.id);
      await context.internalAdapter.updatePassword(user.id, newHash);
    });

    const baseURL = process.env.BETTER_AUTH_URL;
    if (!baseURL) throw new Error("Authentication URL missing");
    const origin = new URL(baseURL).origin;
    const signIn = await auth.handler(new Request(`${origin}/api/auth/sign-in/email`, {
      method: "POST",
      headers: { "content-type": "application/json", origin },
      body: JSON.stringify({ email: targetEmail, password, rememberMe: false }),
    }));
    if (!signIn.ok) throw new Error("Sign-in verification failed");

    const cookie = signIn.headers.get("set-cookie")?.split(";")[0];
    if (!cookie) throw new Error("Session cookie was not issued");
    const sessionResponse = await auth.handler(new Request(`${origin}/api/auth/get-session`, {
      headers: { cookie, origin },
    }));
    if (!sessionResponse.ok) throw new Error("Persisted session verification failed");
    const sessionData = await sessionResponse.json();
    const sessionId = sessionData?.session?.id;
    if (sessionData?.user?.email !== targetEmail || typeof sessionId !== "string") {
      throw new Error("Persisted session did not match the target user");
    }
    const persisted = await prisma.session.findUnique({ where: { id: sessionId }, select: { userId: true } });
    if (persisted?.userId !== user.id) throw new Error("Session was not persisted for the target user");

    const signOut = await auth.handler(new Request(`${origin}/api/auth/sign-out`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie, origin },
      body: JSON.stringify({}),
    }));
    if (!signOut.ok) throw new Error("Sign-out verification failed");
    const sessionAfterSignOut = await prisma.session.findUnique({ where: { id: sessionId }, select: { id: true } });
    if (sessionAfterSignOut) throw new Error("Session revocation verification failed");

    const [usersAfter, accountsAfter, sessionsAfter] = await Promise.all([
      prisma.user.count(),
      prisma.account.count(),
      prisma.session.count(),
    ]);
    return json({
      success: true,
      email: targetEmail,
      userId: user.id,
      loginVerified: true,
      persistedSessionVerified: true,
      sessionRevoked: true,
      counts: {
        before: { users: usersBefore, accounts: accountsBefore, sessions: sessionsBefore },
        after: { users: usersAfter, accounts: accountsAfter, sessions: sessionsAfter },
      },
    });
  } catch {
    return json({ error: "Credential reset or authentication verification failed" }, 500);
  }
}
