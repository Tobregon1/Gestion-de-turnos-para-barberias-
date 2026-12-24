import { NextResponse } from "next/server";
import { getAuthenticatedStaff } from "@/lib/auth";
import { isSupabaseAuthConfigured } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const authConfigured = isSupabaseAuthConfigured();
    const ctx = await getAuthenticatedStaff();

    return NextResponse.json({
      authConfigured,
      authenticated: ctx.authenticated,
      needsInitialSetup: ctx.needsInitialSetup,
      staff: ctx.staff,
      email: ctx.email,
    });
  } catch (error) {
    console.error("GET /api/auth/status error:", error);
    return NextResponse.json(
      { error: "Error al verificar estado de autenticación" },
      { status: 500 }
    );
  }
}
