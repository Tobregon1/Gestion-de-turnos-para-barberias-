import { NextResponse } from "next/server";
import { getAuthenticatedStaff } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const ctx = await getAuthenticatedStaff({ checkInitialSetup: true });

    return NextResponse.json({
      authEnabled: ctx.authEnabled,
      authenticated: ctx.authenticated,
      needsInitialSetup: ctx.needsInitialSetup,
      staff: ctx.staff,
    });
  } catch (error) {
    console.error("GET /api/auth/status error:", error);
    return NextResponse.json(
      { error: "Error al verificar estado de sesión" },
      { status: 500 }
    );
  }
}
