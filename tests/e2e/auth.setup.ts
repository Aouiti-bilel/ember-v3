import { expect, test } from "@playwright/test";
import { readE2ECredentials } from "./credentials";

test("sign in to the synthetic cabinet account for authenticated browser tests", async ({ page, baseURL }) => {
  const credentials = readE2ECredentials();
  const signIn = await page.request.post(`${baseURL}/api/auth/sign-in/email`, {
    data: { email: credentials.email, password: credentials.password, rememberMe: true },
    headers: { origin: baseURL!, "content-type": "application/json" },
  });
  expect(signIn.status()).toBe(200);
  const session = await page.request.get(`${baseURL}/api/auth/get-session`);
  expect(session.status()).toBe(200);
  expect((await session.json()).user.email).toBe(credentials.email);

  const storageStatePath = process.env.EMBER_E2E_AUTH_STATE_PATH;
  if (!storageStatePath) throw new Error("Isolated Playwright auth-state path was not configured.");
  await page.context().storageState({ path: storageStatePath });
});
