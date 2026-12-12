import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "better-auth/crypto";
import { randomUUID } from "node:crypto";

type AuthInstance = ReturnType<typeof import("./auth").getAuth>;
type PrismaInstance = typeof import("./prisma").prisma;

const originalEnvironment = {
  BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
  BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
  VERCEL: process.env.VERCEL,
  VERCEL_ENV: process.env.VERCEL_ENV,
  VERCEL_PROJECT_ID: process.env.VERCEL_PROJECT_ID,
  VERCEL_GIT_COMMIT_REF: process.env.VERCEL_GIT_COMMIT_REF,
};
const previewOrigin = "https://ember-v3-preview-git-preview-aouitibilels-projects.vercel.app";
const testId = `auth-test-${randomUUID()}`;
const testEmail = `${testId}@example.test`;
const testPassword = "Correct-Horse-Clinic-27!";
let auth: AuthInstance;
let prisma: PrismaInstance;
let registeredUserId: string | undefined;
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
  if (!process.env.DATABASE_URL?.startsWith("postgres://") && !process.env.DATABASE_URL?.startsWith("postgresql://")) {
    throw new Error("Auth lifecycle tests require the isolated PostgreSQL test database.");
  }
  process.env.BETTER_AUTH_SECRET = "phase5-m3-auth-tests-secret-with-over-32-characters";
  process.env.BETTER_AUTH_URL = "http://localhost:3000";
  process.env.VERCEL = "1";
  process.env.VERCEL_ENV = "preview";
  process.env.VERCEL_PROJECT_ID = "prj_nuMevJ9azbkL9nuNp3hmnaaaWhNo";
  process.env.VERCEL_GIT_COMMIT_REF = "preview";

  const authModule = await import("./auth");
  const prismaModule = await import("./prisma");
  routeHandlers = await import("../app/api/auth/[...all]/route");
  prisma = prismaModule.prisma;
  await prisma.user.create({
    data: {
      id: testId,
      name: "Shared Cabinet Test",
      email: testEmail,
      emailVerified: true,
      accounts: { create: { id: `${testId}-account`, accountId: testId, providerId: "credential", password: await hashPassword(testPassword) } },
    },
  });
  auth = authModule.getAuth();
});

afterAll(async () => {
  if (prisma) await prisma.user.deleteMany({ where: { id: { in: registeredUserId ? [testId, registeredUserId] : [testId] } } });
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
    expect(readAuthEnvironment({ NODE_ENV: "production", BETTER_AUTH_SECRET: "x".repeat(32), BETTER_AUTH_URL: "https://ember.example/" })).toEqual({ secret: "x".repeat(32), baseURL: "https://ember.example", trustedOrigins: ["https://ember.example"] });
    expect(readAuthEnvironment({ BETTER_AUTH_SECRET: "x".repeat(32), BETTER_AUTH_URL: "https://ember.example", VERCEL: "1", VERCEL_ENV: "preview", VERCEL_PROJECT_ID: "prj_nuMevJ9azbkL9nuNp3hmnaaaWhNo", VERCEL_GIT_COMMIT_REF: "preview" }).trustedOrigins).toEqual(["https://ember.example", previewOrigin]);
    expect(readAuthEnvironment({ BETTER_AUTH_SECRET: "x".repeat(32), BETTER_AUTH_URL: "https://ember.example", VERCEL: "1", VERCEL_ENV: "production", VERCEL_PROJECT_ID: "prj_nuMevJ9azbkL9nuNp3hmnaaaWhNo", VERCEL_GIT_COMMIT_REF: "preview" }).trustedOrigins).toEqual(["https://ember.example"]);
    expect(readAuthEnvironment({ BETTER_AUTH_SECRET: "x".repeat(32), BETTER_AUTH_URL: "https://ember.example", VERCEL: "1", VERCEL_ENV: "preview", VERCEL_PROJECT_ID: "another-project", VERCEL_GIT_COMMIT_REF: "preview" }).trustedOrigins).toEqual(["https://ember.example"]);
    expect(readAuthEnvironment({ BETTER_AUTH_SECRET: "x".repeat(32), BETTER_AUTH_URL: "https://ember.example", VERCEL: "1", VERCEL_ENV: "preview", VERCEL_PROJECT_ID: "prj_nuMevJ9azbkL9nuNp3hmnaaaWhNo", VERCEL_GIT_COMMIT_REF: "other-branch" }).trustedOrigins).toEqual(["https://ember.example"]);
  });

  it("keeps email registration enabled and stores expiring sessions", () => {
    expect(auth.options.emailAndPassword).toMatchObject({ enabled: true, disableSignUp: false, minPasswordLength: 12, maxPasswordLength: 128, autoSignIn: true });
    expect(auth.options.trustedOrigins).toContain(previewOrigin);
    expect(auth.options.session).toMatchObject({ expiresIn: 60 * 60 * 12, updateAge: 60 * 60 * 2, storeSessionInDatabase: true, cookieCache: { enabled: false } });
    expect(auth.options.advanced?.useSecureCookies).toBe(false);
  });

  it("registers through Better Auth, creates a session, and handles duplicate emails", async () => {
    const registrationEmail = `${testId}-registration@example.test`;
    const registration = await authRequest("/sign-up/email", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3000" },
      body: JSON.stringify({ name: "Synthetic Registration", email: registrationEmail, password: testPassword, rememberMe: true }),
    });
    expect(registration.status, `Registration failed: ${await registration.clone().text()}`).toBe(200);
    const registered = await registration.json();
    expect(registered.user.email).toBe(registrationEmail);
    expect(typeof registered.user.id).toBe("string");
    registeredUserId = registered.user.id;
    const registrationCookie = cookieHeader(registration);
    const registrationSession = await authRequest("/get-session", { headers: { cookie: registrationCookie } });
    expect(registrationSession.status).toBe(200);
    expect((await registrationSession.json()).user.email).toBe(registrationEmail);

    const duplicate = await authRequest("/sign-up/email", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3000" },
      body: JSON.stringify({ name: "Synthetic Registration", email: registrationEmail, password: testPassword }),
    });
    expect(duplicate.status).toBe(422);
    expect((await duplicate.json()).code).toBe("USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL");

    expect(await prisma.user.findUnique({ where: { id: testId } })).not.toBeNull();
    expect(await prisma.user.findUnique({ where: { email: registrationEmail } })).not.toBeNull();

    const registrationSignOut = await authRequest("/sign-out", {
      method: "POST",
      headers: { cookie: registrationCookie, origin: "http://localhost:3000" },
    });
    expect(registrationSignOut.status).toBe(200);
    expect(await getValidatedSession(registrationCookie)).toBeNull();

    const invalid = await signIn("Wrong-Password-Clinic-27!");
    expect(invalid.response.status).toBeGreaterThanOrEqual(400);
    const message = JSON.stringify(await invalid.response.json()).toLowerCase();
    expect(message).not.toContain(testEmail);
  });

  it("allows only the installed sign-in, sign-up, session, and sign-out endpoints and methods", async () => {
    expect(auth.api.signInEmail.path).toBe("/sign-in/email");
    expect(auth.api.signUpEmail.path).toBe("/sign-up/email");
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

    const previewSignIn = await routedAuthRequest("/sign-in/email", {
      method: "POST",
      headers: { "content-type": "application/json", origin: previewOrigin },
      body: JSON.stringify({ email: testEmail, password: testPassword, rememberMe: true }),
    });
    expect(previewSignIn.status).toBe(200);
  });

  it("allows registration and rejects management, unknown endpoints, and unsupported methods at the route boundary", async () => {
    const signUpResponse = await routedAuthRequest("/sign-up/email", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3000" },
      body: JSON.stringify({ name: "Routed Registration", email: `${testId}-route@example.test`, password: testPassword }),
    });
    expect(signUpResponse.status).toBe(200);
    const routedSignUp = await signUpResponse.json();
    await prisma.user.delete({ where: { id: routedSignUp.user.id } });

    for (const endpoint of ["/update-user", "/change-password", "/delete-user", "/list-sessions", "/revoke-session", "/unknown"]) {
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
    const wrongSignUpMethod = await routedAuthRequest("/sign-up/email", { method: "GET" });
    expect(wrongSignUpMethod.status).toBe(405);
    expect(wrongSignUpMethod.headers.get("allow")).toBe("POST");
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
