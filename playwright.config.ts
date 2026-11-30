import { defineConfig, devices } from "@playwright/test";
import path from "node:path";

if (process.platform === "win32") {
  const system32 = path.join(process.env.SystemRoot ?? "C:\\Windows", "System32");
  const pathEntries = (process.env.PATH ?? "").split(path.delimiter);
  if (!pathEntries.some((entry) => entry.toLowerCase() === system32.toLowerCase())) {
    process.env.PATH = [...pathEntries, system32].filter(Boolean).join(path.delimiter);
  }
}

const databaseUrl = "file:./prisma/ember-e2e.db";
const externalServer = process.env.PLAYWRIGHT_EXTERNAL_SERVER === "1";
const port = process.env.PLAYWRIGHT_PORT ?? "3000";
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  timeout: 90_000,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    ...devices["Desktop Chrome"],
  },
  globalSetup: externalServer ? undefined : "./tests/e2e/global-setup.ts",
  webServer: externalServer ? undefined : {
    command: `node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port ${port}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 60_000,
    name: "Next.js production server",
    stdout: "pipe",
    stderr: "pipe",
    env: { DATABASE_URL: databaseUrl, PHONE_DEFAULT_REGION: "TN" },
  },
});
