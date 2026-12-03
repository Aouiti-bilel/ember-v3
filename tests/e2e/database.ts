import { Client } from "pg";

export async function queryTestDatabase<T extends Record<string, unknown> = Record<string, unknown>>(sql: string, values: unknown[] = []) {
  const connectionString = process.env.EMBER_E2E_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!connectionString) throw new Error("Isolated PostgreSQL test database URL is missing.");
  const client = new Client({ connectionString });
  await client.connect();
  try {
    return await client.query<T>(sql, values);
  } finally {
    await client.end();
  }
}
