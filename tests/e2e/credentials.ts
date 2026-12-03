import { readFileSync } from "node:fs";

type TestCredentials = { email: string; password: string };

export function readE2ECredentials(): TestCredentials {
  const credentialsPath = process.env.EMBER_E2E_CREDENTIALS_PATH;
  if (!credentialsPath) throw new Error("Isolated Playwright credentials path was not configured.");
  const parsed: unknown = JSON.parse(readFileSync(credentialsPath, "utf8"));
  if (!parsed || typeof parsed !== "object" || !("email" in parsed) || !("password" in parsed)
    || typeof parsed.email !== "string" || typeof parsed.password !== "string") {
    throw new Error("Isolated Playwright credentials file is malformed.");
  }
  return { email: parsed.email, password: parsed.password };
}
