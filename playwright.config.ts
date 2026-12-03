import { defineConfig, devices } from "@playwright/test";
import path from "node:path";

if (process.platform === "win32") {
  const system32 = path.join(process.env.SystemRoot ?? "C:\\Windows", "System32");
  const pathEntries = (process.env.PATH ?? "").split(path.delimiter);
  if (!pathEntries.some((entry) => entry.toLowerCase() === system32.toLowerCase())) {
    process.env.PATH = [...pathEntries, system32].filter(Boolean).join(path.delimiter);
  }
}

const runId = process.env.EMBER_E2E_RUN_ID;
const runDirectory = process.env.EMBER_E2E_RUN_DIRECTORY;
const outputDirectory = process.env.EMBER_E2E_OUTPUT_DIR;
const databaseUrl = process.env.EMBER_E2E_DATABASE_URL;
const isolatedDistDirectory = `.next-e2e-${runId}`;
if (!runId || !runDirectory || !outputDirectory || !databaseUrl) throw new Error("Run npm run test:e2e to create an isolated PostgreSQL test database.");
const testDatabaseUrl = new URL(databaseUrl);
if (!/^\/ember_m5_e2e_[0-9a-f]+$/i.test(testDatabaseUrl.pathname) || !["127.0.0.1", "localhost", "::1"].includes(testDatabaseUrl.hostname)) {
  throw new Error("Playwright only accepts its isolated local ember_m5_e2e_* PostgreSQL database.");
}
const port = process.env.PLAYWRIGHT_PORT ?? "3101";
const baseURL = `http://127.0.0.1:${port}`;
const authStatePath = path.join(runDirectory, "auth-state.json");
const credentialsPath = path.join(runDirectory, "credentials.json");

process.env.EMBER_E2E_RUN_ID = runId;
process.env.EMBER_E2E_RUN_DIRECTORY = runDirectory;
process.env.EMBER_E2E_OUTPUT_DIR = outputDirectory;
process.env.EMBER_E2E_DATABASE_URL = databaseUrl;
process.env.EMBER_E2E_AUTH_STATE_PATH = authStatePath;
process.env.EMBER_E2E_CREDENTIALS_PATH = credentialsPath;
process.env.EMBER_E2E_DIST_DIR = isolatedDistDirectory;
process.env.DATABASE_URL = databaseUrl;
process.env.DATABASE_URL_POOLED = databaseUrl;
process.env.BETTER_AUTH_SECRET = "isolated-playwright-only-secret-with-adequate-length";
process.env.BETTER_AUTH_URL = baseURL;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  timeout: 90_000,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: "list",
  outputDir: outputDirectory,
  use: {
    baseURL,
    trace: "retain-on-failure",
    ...devices["Desktop Chrome"],
  },
  globalSetup: "./tests/e2e/global-setup.ts",
  webServer: {
    command: "node scripts/run-isolated-playwright-server.mjs",
    url: `${baseURL}/api/auth/get-session`,
    reuseExistingServer: false,
    timeout: 60_000,
    gracefulShutdown: { signal: "SIGTERM", timeout: 5_000 },
    name: "Isolated Ember V3 test server",
    stdout: "pipe",
    stderr: "pipe",
    env: {
      DATABASE_URL: databaseUrl,
      DATABASE_URL_POOLED: databaseUrl,
      BETTER_AUTH_SECRET: "isolated-playwright-only-secret-with-adequate-length",
      BETTER_AUTH_URL: baseURL,
      PHONE_DEFAULT_REGION: "TN",
      EMBER_E2E_RUN_ID: runId,
      EMBER_E2E_RUN_DIRECTORY: runDirectory,
      EMBER_E2E_DIST_DIR: isolatedDistDirectory,
    },
  },
  projects: [
    {
      name: "authentication-setup",
      testMatch: /auth\.setup\.ts/,
      use: { ...devices["Desktop Chrome"], storageState: { cookies: [], origins: [] } },
    },
    {
      name: "chromium",
      dependencies: ["authentication-setup"],
      testIgnore: /auth\.setup\.ts/,
      use: { ...devices["Desktop Chrome"], storageState: authStatePath },
    },
  ],
});
