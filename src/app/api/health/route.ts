import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";

export async function GET() {
  return NextResponse.json({
    ok: true,
    mode: isDatabaseConfigured ? "postgres" : "localstorage",
  });
}
