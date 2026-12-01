import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "better-auth/crypto";
import { rmSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

type AuthInstance = ReturnType<typeof import("./auth").getAuth>;
type PrismaInstance = typeof import("./prisma").prisma;

const originalEnvironment = {
  DATABASE_URL: process.env.DATABASE_URL,
  BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
  BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
};
const databaseFileName = `.auth-lifecycle-${process.pid}-${randomUUID()}.db`;
const databaseFile = path.join(process.cwd(), "prisma", databaseFileName);
const testEmail = "shared-cabinet@example.test";
const testPassword = "Correct-Horse-Clinic-27!";
let auth: AuthInstance;
let prisma: PrismaInstance;
let routeHandlers: typeof import("../app/api/auth/[...all]/route");

async function authRequest(pathname: string, init?: RequestInit) {
  return auth.handler(new Request(`http://localhost:3000/api/auth${pathname}`, init));
}

async function routedAuthRequest(pathname: string, init: RequestInit = {}) {
  const request = new Request(`http://localhost:3000/api/auth${pathname}`, init);
  const method = (init.method ?? "GET").toUpperCase() as keyof typeof routeHandlers;
  const handler = routeHandlers[method];
  if (typeof handler !== "function") throw new Error(`No route handler exported for ${method}`);
  return handler(request);
}

function cookieHeader(response: Response) {
  const cookies = response.headers.getSetCookie().map((cookie) => cookie.split(";", 1)[0]);
  const sessionCookie = cookies.find((cookie) => cookie.includes("session_token="));
  if (!sessionCookie) throw new Error("Sign-in response did not set a session cookie.");
  return cookies.join("; ");
}

async function signIn(password = testPassword) {
  const response = await authRequest("/sign-in/email", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: testEmail, password, rememberMe: true }),
  });
  return { response, cookie: response.ok ? cookieHeader(response) : "" };
}

async function getSession(cookie: string) {
  return authRequest("/get-session", { headers: { cookie } });
}

async function getValidatedSession(cookie: string) {
  return auth.api.getSession({ headers: new Headers({ cookie }) });
}

beforeAll(async () => {
  process.env.DATABASE_URL = `file:./prisma/${databaseFileName}`;
  process.env.BETTER_AUTH_SECRET = "phase5-m3-auth-tests-secret-with-over-32-characters";
  process.env.BETTER_AUTH_URL = "http://localhost:3000";

  const authModule = await import("./auth");
  const prismaModule = await import("./prisma");
  routeHandlers = await import("../app/api/auth/[...all]/route");
  prisma = prismaModule.prisma;

  await prisma.$executeRawUnsafe(`CREATE TABLE "User" ("id" TEXT NOT NULL PRIMARY KEY, "name" TEXT NOT NULL, "email" TEXT NOT NULL, "emailVerified" BOOLEAN NOT NULL DEFAULT false, "image" TEXT, "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" DATETIME NOT NULL)`);
  await prisma.$executeRawUnsafe(`CREATE TABLE "Session" ("id" TEXT NOT NULL PRIMARY KEY, "expiresAt" DATETIME NOT NULL, "token" TEXT NOT NULL, "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" DATETIME NOT NULL, "ipAddress" TEXT, "userAgent" TEXT, "userId" TEXT NOT NULL, CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE)`);
  await prisma.$executeRawUnsafe(`CREATE TABLE "Account" ("id" TEXT NOT NULL PRIMARY KEY, "accountId" TEXT NOT NULL, "providerId" TEXT NOT NULL, "userId" TEXT NOT NULL, "accessToken" TEXT, "refreshToken" TEXT, "idToken" TEXT, "accessTokenExpiresAt" DATETIME, "refreshTokenExpiresAt" DATETIME, "scope" TEXT, "password" TEXT, "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" DATETIME NOT NULL, CONSTRAINT "Account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE)`);
  await prisma.$executeRawUnsafe(`CREATE TABLE "Verification" ("id" TEXT NOT NULL PRIMARY KEY, "identifier" TEXT NOT NULL, "value" TEXT NOT NULL, "expiresAt" DATETIME NOT NULL, "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" DATETIME NOT NULL)`);
  await prisma.$executeRawUnsafe(`CREATE UNIQUE INDEX "User_email_key" ON "User"("email")`);
  await prisma.$executeRawUnsafe(`CREATE UNIQUE INDEX "Session_token_key" ON "Session"("token")`);
  await prisma.$executeRawUnsafe(`CREATE INDEX "Session_userId_idx" ON "Session"("userId")`);
  await prisma.$executeRawUnsafe(`CREATE INDEX "Account_userId_idx" ON "Account"("userId")`);
  await prisma.$executeRawUnsafe(`CREATE INDEX "Verification_identifier_idx" ON "Verification"("identifier")`);

  auth = authModule.getAuth();
  const context = await auth.$context;
  const user = await context.internalAdapter.createUser({ name: "Shared Cabinet Test", email: testEmail, emailVerified: true }, { method: "admin" });
  await context.internalAdapter.createAccount({ accountId: user.id, providerId: "credential", userId: user.id, password: await hashPassword(testPassword) });
});

afterAll(async () => {
  if (prisma) await prisma.$disconnect();
  for (const suffix of ["", "-journal", "-wal", "-shm"]) {
    rmSync(`${databaseFile}${suffix}`, { force: true });
  }
  for (const [key, value] of Object.entries(originalEnvironment)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("Better Auth configuration and session lifecycle", () => {
  it("requires a strong secret and a valid production HTTPS origin", async () => {
    const { readAuthEnvironment } = await import("./auth");
    expect(() => readAuthEnvironment({})).toThrow("BETTER_AUTH_SECRET must be configured");
    expect(() => readAuthEnvironment({ BETTER_AUTH_SECRET: "short" })).toThrow("at least 32 characters");
    expect(() => readAuthEnvironment({ BETTER_AUTH_SECRET: "x".repeat(32) })).toThrow("BETTER_AUTH_URL must be configured");
    expect(() => readAuthEnvironment({ BETTER_AUTH_SECRET: "x".repeat(32), BETTER_AUTH_URL: "not a url" })).toThrow("absolute HTTP or HTTPS origin");
    expect(() => readAuthEnvironment({ NODE_ENV: "production", BETTER_AUTH_SECRET: "x".repeat(32), BETTER_AUTH_URL: "http://localhost:3000" })).toThrow("must use HTTPS in production");
    expect(readAuthEnvironment({ NODE_ENV: "production", BETTER_AUTH_SECRET: "x".repeat(32), BETTER_AUTH_URL: "https://ember.example/" })).toEqual({ secret: "x".repeat(32), baseURL: "https://ember.example" });
  });

  it("keeps one shared account configuration, disables registration, and stores expiring sessions", () => {
    expect(auth.options.emailAndPassword).toMatchObject({ enabled: true, disableSignUp: true, minPasswordLength: 12, maxPasswordLength: 128 });
    expect(auth.options.session).toMatchObject({ expiresIn: 60 * 60 * 12, updateAge: 60 * 60 * 2, storeSessionInDatabase: true });
    expect(auth.options.advanced?.useSecureCookies).toBe(false);
  });

  it("rejects public registration and reports invalid credentials without exposing account details", async () => {
    const registration = await authRequest("/sign-up/email", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Not Allowed", email: "new@example.test", password: testPassword }),
    });
    expect(registration.status).toBeGreaterThanOrEqual(400);
    expect(await prisma.user.count()).toBe(1);

    const invalid = await signIn("Wrong-Password-Clinic-27!");
    expect(invalid.response.status).toBeGreaterThanOrEqual(400);
    const message = JSON.stringify(await invalid.response.json()).toLowerCase();
    expect(message).not.toContain(testEmail);
  });

  it("allows only the installed sign-in, session, and sign-out endpoints and methods", async () => {
    expect(auth.api.signInEmail.path).toBe("/sign-in/email");
    expect(auth.api.signInEmail.options.method).toContain("POST");
    expect(auth.api.getSession.path).toBe("/get-session");
    expect(auth.api.getSession.options.method).toContain("GET");
    expect(auth.api.signOut.path).toBe("/sign-out");
    expect(auth.api.signOut.options.method).toContain("POST");

    const signInResponse = await routedAuthRequest("/sign-in/email", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3000" },
      body: JSON.stringify({ email: testEmail, password: testPassword, rememberMe: true }),
    });
    expect(signInResponse.status).toBe(200);
    const cookie = cookieHeader(signInResponse);
    const sessionResponse = await routedAuthRequest("/get-session", { headers: { cookie } });
    expect(sessionResponse.status).toBe(200);
    expect((await sessionResponse.json()).user.email).toBe(testEmail);

    const signOutResponse = await routedAuthRequest("/sign-out", {
      method: "POST",
      headers: { cookie, origin: "http://localhost:3000" },
    });
    expect(signOutResponse.status).toBe(200);
    const afterSignOut = await routedAuthRequest("/get-session", { headers: { cookie } });
    expect(afterSignOut.status).toBe(200);
    expect(await afterSignOut.json()).toBeNull();
  });

  it("rejects registration, management, unknown endpoints, and unsupported methods at the route boundary", async () => {
    for (const endpoint of ["/sign-up/email", "/update-user", "/change-password", "/delete-user", "/list-sessions", "/revoke-session", "/unknown"]) {
      const response = await routedAuthRequest(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json", origin: "http://localhost:3000" },
        body: "{}",
      });
      expect(response.status, endpoint).toBe(404);
    }

    const wrongSessionMethod = await routedAuthRequest("/get-session", { method: "POST" });
    expect(wrongSessionMethod.status).toBe(405);
    expect(wrongSessionMethod.headers.get("allow")).toBe("GET");
    const wrongSignInMethod = await routedAuthRequest("/sign-in/email", { method: "GET" });
    expect(wrongSignInMethod.status).toBe(405);
    expect(wrongSignInMethod.headers.get("allow")).toBe("POST");
    for (const method of ["HEAD", "OPTIONS", "PUT", "PATCH", "DELETE"]) {
      const unsupported = await routedAuthRequest("/sign-out", { method });
      expect(unsupported.status, method).toBe(405);
      expect(unsupported.headers.get("allow"), method).toBe("POST");
    }
  });

  it("creates a persistent session, validates it, and revokes it on sign-out", async () => {
    const { response, cookie } = await signIn();
    expect(response.status).toBe(200);
    const result = await response.json();
    expect(result.user.email).toBe(testEmail);

    const active = await getSession(cookie);
    expect(active.status).toBe(200);
    const sessionData = await active.json();
    expect(sessionData.user.email).toBe(testEmail);
    expect((await getValidatedSession(cookie))?.user.email).toBe(testEmail);
    const storedSession = await prisma.session.findUnique({ where: { id: sessionData.session.id } });
    expect(storedSession).not.toBeNull();
    expect(storedSession!.expiresAt.getTime()).toBeGreaterThan(Date.now() + 11 * 60 * 60 * 1000);

    const signOut = await authRequest("/sign-out", { method: "POST", headers: { cookie } });
    expect(signOut.status).toBe(200);
    expect(signOut.headers.getSetCookie().join(";").toLowerCase()).toMatch(/max-age=0|1970/);
    expect(await prisma.session.findUnique({ where: { id: storedSession!.id } })).toBeNull();
    expect(await (await getSession(cookie)).json()).toBeNull();
    expect(await getValidatedSession(cookie)).toBeNull();
  });

  it("rejects a session after its stored expiration time", async () => {
    const { response, cookie } = await signIn();
    expect(response.status).toBe(200);
    const active = await getSession(cookie);
    const sessionData = await active.json();
    await prisma.session.update({ where: { id: sessionData.session.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    const expired = await getSession(cookie);
    expect(expired.status).toBe(200);
    expect(await expired.json()).toBeNull();
    expect(await getValidatedSession(cookie)).toBeNull();
  });
});
