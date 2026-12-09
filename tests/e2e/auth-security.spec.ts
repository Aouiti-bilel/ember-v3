import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readE2ECredentials } from "./credentials";
import { queryTestDatabase } from "./database";

const privateRoutes = [
  "/dashboard", "/appointments", "/appointments/new", "/appointments/e2e-appointment",
  "/appointments/e2e-appointment/edit", "/calendar", "/clinic-hours", "/patients",
  "/patients/new", "/patients/e2e-patient", "/patients/e2e-patient/edit", "/waiting-room",
];

async function signIn(page: import("@playwright/test").Page, password?: string) {
  const credentials = readE2ECredentials();
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(credentials.email);
  await page.getByLabel("Password").fill(password ?? credentials.password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("unauthenticated direct navigation cannot render any private route", async ({ browser }) => {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  for (const route of privateRoutes) {
    await page.goto(route);
    await expect(page, route).toHaveURL(/\/sign-in$/);
    await expect(page.getByRole("heading", { name: "Sign in to Ember" })).toBeVisible();
  }
  await context.close();
});

test("authenticated sessions can refresh private routes and are redirected away from sign-in", async ({ page }) => {
  for (const route of privateRoutes) {
    await page.goto(route);
    await expect(page, route).not.toHaveURL(/\/sign-in$/);
    await page.reload();
    await expect(page, route).not.toHaveURL(/\/sign-in$/);
  }
  await page.goto("/sign-in");
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("sign-in errors remain generic", async ({ browser }) => {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  const credentials = readE2ECredentials();
  await signIn(page, "Wrong-E2E-Password-Only-42!");
  await expect(page.locator(".sign-in-error")).toHaveText("The email or password is incorrect.");
  await expect(page.getByText(credentials.email)).toHaveCount(0);
  await context.close();
});

test("public sign-up validates confirmation, creates a session, and handles duplicate email", async ({ browser, baseURL, request }) => {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  const email = `signup-${randomUUID()}@example.test`;
  const password = "E2E-Registration-Password-42!";
  await page.goto("/sign-up");
  await page.getByLabel("Full name").fill("Synthetic Registration");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password").fill("Different-E2E-Password-42!");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.locator(".sign-in-error")).toHaveText("Password confirmation does not match.");
  await expect(page).toHaveURL(/\/sign-up$/);

  await page.getByLabel("Confirm password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  const sessionResponse = await page.request.get(`${baseURL}/api/auth/get-session`);
  expect(sessionResponse.status()).toBe(200);
  expect((await sessionResponse.json()).user).toMatchObject({ name: "Synthetic Registration", email });

  const duplicate = await request.post(`${baseURL}/api/auth/sign-up/email`, {
    data: { name: "Synthetic Registration", email, password },
    headers: { origin: baseURL! },
  });
  expect(duplicate.status()).toBe(422);
  expect((await duplicate.json()).code).toBe("USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL");
  await context.close();
});

test("session survives refresh, then sign-out revokes it", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  await signIn(page);
  await expect(page).toHaveURL(/\/dashboard$/);
  const sessionResponse = await page.request.get(`${baseURL}/api/auth/get-session`);
  expect(sessionResponse.status()).toBe(200);
  const sessionBefore = await sessionResponse.json();
  expect(sessionBefore.user.email).toBe("cabinet.e2e@example.test");

  await page.reload();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  await expect.poll(async () => {
    const response = await page.request.get(`${baseURL}/api/auth/get-session`);
    return (await response.json())?.user?.email ?? null;
  }).toBe("cabinet.e2e@example.test");

  await page.locator(".doctor-profile-trigger").click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
  const afterSignOut = await page.request.get(`${baseURL}/api/auth/get-session`);
  expect(await afterSignOut.json()).toBeNull();
  const revoked = await queryTestDatabase('SELECT COUNT(*)::int AS count FROM "Session" WHERE "id" = $1', [sessionBefore.session.id]);
  expect(revoked.rows[0].count).toBe(0);
  await page.goto("/patients");
  await expect(page).toHaveURL(/\/sign-in$/);
  await context.close();
});

test("expired sessions no longer authorize private pages", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  await signIn(page);
  await expect(page).toHaveURL(/\/dashboard$/);
  const sessionResponse = await page.request.get(`${baseURL}/api/auth/get-session`);
  const session = await sessionResponse.json();
  expect(session?.session?.id).toBeTruthy();
  const expiryUpdate = await queryTestDatabase('UPDATE "Session" SET "expiresAt" = $1 WHERE "id" = $2 RETURNING floor(extract(epoch from "expiresAt") * 1000) AS "expiresAtMs"', [new Date(0), session.session.id]);
  expect(expiryUpdate.rowCount).toBe(1);
  expect(Number(expiryUpdate.rows[0].expiresAtMs)).toBe(0);
  const expiredSession = await page.request.get(`${baseURL}/api/auth/get-session`);
  expect(await expiredSession.json()).toBeNull();
  await page.goto("/patients");
  await expect(page).toHaveURL(/\/sign-in$/);
  await context.close();
});

test("direct unauthenticated Server Action submission is rejected without a database write", async ({ browser, page }) => {
  const beforeResult = await queryTestDatabase('SELECT COUNT(*)::int AS count FROM "Patient"');
  const beforeCount = beforeResult.rows[0].count as number;

  let captured: { url: string; headers: Record<string, string>; body: Buffer } | undefined;
  page.on("request", async (request) => {
    if (request.method() !== "POST" || !new URL(request.url()).pathname.endsWith("/patients/new")) return;
    const body = request.postDataBuffer();
    if (!body) return;
    captured = { url: request.url(), headers: await request.allHeaders(), body };
  });
  await page.goto("/patients/new");
  await page.getByLabel("Full name").fill("Synthetic Unauthorized Action Attempt");
  await page.getByRole("button", { name: "Save patient" }).click();
  await expect(page.getByRole("heading", { name: "Synthetic Unauthorized Action Attempt" })).toBeVisible();
  await expect.poll(() => captured).toBeDefined();

  const anonymous = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const headers = Object.fromEntries(Object.entries(captured!.headers).filter(([name]) => [
    "accept", "content-type", "next-action", "next-router-state-tree", "next-url", "origin", "rsc",
  ].includes(name.toLowerCase())));
  delete headers.cookie;
  const response = await anonymous.request.post(captured!.url, {
    data: captured!.body,
    headers,
    maxRedirects: 0,
  });
  // Next.js Server Action redirects are returned as a 200 Flight response; the database check below
  // verifies the unauthenticated replay did not perform the action a second time.
  expect(response.status()).toBe(200);
  await anonymous.close();

  const afterResult = await queryTestDatabase('SELECT COUNT(*)::int AS count FROM "Patient"');
  const unauthorizedActionResult = await queryTestDatabase('SELECT COUNT(*)::int AS count FROM "Patient" WHERE "fullName" = $1', ["Synthetic Unauthorized Action Attempt"]);
  expect(afterResult.rows[0].count).toBe(beforeCount + 1);
  expect(unauthorizedActionResult.rows[0].count).toBe(1);
});

test("Arabic route response retains RTL document direction", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "ember-v3-locale", value: "ar", url: baseURL! }]);
  await page.goto("/patients");
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
});
