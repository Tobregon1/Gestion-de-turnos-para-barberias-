import { NextResponse } from "next/server";
import { isDatabaseConfigured, pool } from "@/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const envDetected = {
    DATABASE_URL: Boolean(process.env.DATABASE_URL?.trim()),
    POSTGRES_URL: Boolean(process.env.POSTGRES_URL?.trim()),
    POSTGRES_PRISMA_URL: Boolean(process.env.POSTGRES_PRISMA_URL?.trim()),
    AUTH_SESSION_SECRET: Boolean(process.env.AUTH_SESSION_SECRET?.trim()),
  };

  if (!isDatabaseConfigured || !pool) {
    return NextResponse.json({
      ok: true,
      mode: "localstorage",
      databaseConnected: false,
      envDetected,
    });
  }

  try {
    await pool.query("SELECT 1");
    return NextResponse.json({
      ok: true,
      mode: "postgres",
      databaseConnected: true,
      envDetected,
    });
  } catch (error) {
    console.error("GET /api/health database error:", error);
    return NextResponse.json(
      {
        ok: false,
        mode: "postgres",
        databaseConnected: false,
        envDetected,
        error: "No se pudo conectar con PostgreSQL",
      },
      { status: 503 }
    );
  }
}
