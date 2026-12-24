import { NextResponse } from "next/server";
import { isDatabaseConfigured, pool } from "@/db";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isDatabaseConfigured || !pool) {
    return NextResponse.json({
      ok: true,
      mode: "localstorage",
      databaseConnected: false,
    });
  }

  try {
    await pool.query("SELECT 1");
    return NextResponse.json({
      ok: true,
      mode: "postgres",
      databaseConnected: true,
    });
  } catch (error) {
    console.error("GET /api/health database error:", error);
    return NextResponse.json(
      {
        ok: false,
        mode: "postgres",
        databaseConnected: false,
        error: "No se pudo conectar con PostgreSQL",
      },
      { status: 503 }
    );
  }
}
