import { spawnSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import path from "node:path";

export default function globalSetup() {
  const projectDir = process.cwd();
  const databaseFile = path.join(projectDir, "prisma", "ember-e2e.db");
  if (existsSync(databaseFile)) rmSync(databaseFile, { force: true });
  const result = spawnSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], {
    cwd: projectDir,
    env: { ...process.env, DATABASE_URL: "file:./prisma/ember-e2e.db", PHONE_DEFAULT_REGION: "TN" },
    stdio: "inherit",
  });
  if (result.status !== 0) throw new Error(`Prisma test database setup failed (status ${result.status ?? "unknown"}).`);
}
