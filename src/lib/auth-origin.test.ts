import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.mock("./prisma", () => ({ prisma: {} }));
import { getAuth, readAuthEnvironment } from "./auth";

const previewOrigin = "https://ember-v3-preview-git-preview-aouitibilels-projects.vercel.app";
const originalEnvironment = {
  BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
  BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
  VERCEL: process.env.VERCEL,
  VERCEL_ENV: process.env.VERCEL_ENV,
  VERCEL_PROJECT_ID: process.env.VERCEL_PROJECT_ID,
  VERCEL_GIT_COMMIT_REF: process.env.VERCEL_GIT_COMMIT_REF,
};

beforeAll(() => {
  process.env.BETTER_AUTH_SECRET = "preview-origin-test-secret-long-enough-for-better-auth";
  process.env.BETTER_AUTH_URL = "https://ember.example";
  process.env.VERCEL = "1";
  process.env.VERCEL_ENV = "preview";
  process.env.VERCEL_PROJECT_ID = "prj_nuMevJ9azbkL9nuNp3hmnaaaWhNo";
  process.env.VERCEL_GIT_COMMIT_REF = "preview";
});

afterAll(() => {
  for (const [key, value] of Object.entries(originalEnvironment)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("Preview Better Auth origin scope", () => {
  it("adds only the exact Preview project's preview branch origin", () => {
    expect(readAuthEnvironment().trustedOrigins).toEqual(["https://ember.example", previewOrigin]);
    expect(readAuthEnvironment({
      BETTER_AUTH_SECRET: "x".repeat(32),
      BETTER_AUTH_URL: "https://ember.example",
      VERCEL: "1",
      VERCEL_ENV: "production",
      VERCEL_PROJECT_ID: "prj_nuMevJ9azbkL9nuNp3hmnaaaWhNo",
      VERCEL_GIT_COMMIT_REF: "preview",
    }).trustedOrigins).toEqual(["https://ember.example"]);
  });

  it("passes origin validation for the reported Preview hostname", async () => {
    const response = await getAuth().handler(new Request(`${previewOrigin}/api/auth/sign-in/email`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: previewOrigin },
      body: "{}",
    }));
    expect(response.status).toBe(400);
    expect(await response.json()).not.toMatchObject({ code: "INVALID_ORIGIN" });
  });
});
