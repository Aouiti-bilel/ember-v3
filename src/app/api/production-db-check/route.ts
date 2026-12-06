
import "server-only";

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getRequestSession } from "@/lib/auth-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function connectionTarget(value: string | undefined) {
  if (!value) return null;

  try {
    const url = new URL(value);
    return {
      host: url.hostname,
      database: decodeURIComponent(url.pathname.slice(1)),
    };
  } catch {
    return null;
  }
}

export async function GET() {
  const session = await getRequestSession();

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [database] = await prisma.$queryRaw<
      Array<{
        database_name: string;
        server_address: string | null;
        server_port: number;
        postgres_version: string;
      }>
    >`
      SELECT
        current_database() AS database_name,
        inet_server_addr()::text AS server_address,
        inet_server_port() AS server_port,
        version() AS postgres_version
    `;

    return NextResponse.json({
      directTarget: connectionTarget(process.env.DATABASE_URL),
      pooledTarget: connectionTarget(process.env.DATABASE_URL_POOLED),
      connectedDatabase: database.database_name,
      serverAddress: database.server_address,
      serverPort: database.server_port,
      postgresVersion: database.postgres_version,
    });
  } catch {
    return NextResponse.json(
      { error: "Database diagnostic failed" },
      { status: 503 },
    );
  }
}
