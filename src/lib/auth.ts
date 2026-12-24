import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { eq, sql } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import { staffProfiles } from "@/db/schema";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/session";
import { serializeStaffProfile } from "@/lib/serializers";
import type { StaffRole } from "@/lib/validations";

export interface StaffSession {
  id: string;
  username: string;
  fullName: string;
  role: StaffRole;
  barberId: string | null;
  active: boolean;
}

export type AuthCheckResult =
  | { ok: true; staff: StaffSession | null }
  | { ok: false; response: NextResponse };

export async function getAuthenticatedStaff(): Promise<{
  authEnabled: boolean;
  authenticated: boolean;
  staff: StaffSession | null;
  needsInitialSetup: boolean;
}> {
  if (!isDatabaseConfigured || !db) {
    return {
      authEnabled: false,
      authenticated: true,
      staff: {
        id: "local-admin",
        username: "admin",
        fullName: "Administrador Local",
        role: "admin",
        barberId: null,
        active: true,
      },
      needsInitialSetup: false,
    };
  }

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(staffProfiles);

  const needsInitialSetup = count === 0;

  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const payload = await verifySessionToken(token);

  if (!payload) {
    return {
      authEnabled: true,
      authenticated: false,
      staff: null,
      needsInitialSetup,
    };
  }

  const [row] = await db
    .select()
    .from(staffProfiles)
    .where(eq(staffProfiles.id, payload.sub))
    .limit(1);

  if (!row || !row.active) {
    return {
      authEnabled: true,
      authenticated: false,
      staff: null,
      needsInitialSetup,
    };
  }

  return {
    authEnabled: true,
    authenticated: true,
    staff: serializeStaffProfile(row),
    needsInitialSetup: false,
  };
}

export async function requireStaff(options?: {
  adminOnly?: boolean;
}): Promise<AuthCheckResult> {
  if (!isDatabaseConfigured || !db) {
    return { ok: true, staff: null };
  }

  const ctx = await getAuthenticatedStaff();

  if (!ctx.authenticated || !ctx.staff) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "No autenticado. Iniciá sesión para continuar." },
        { status: 401 }
      ),
    };
  }

  if (options?.adminOnly && ctx.staff.role !== "admin") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Esta acción requiere permisos de administrador." },
        { status: 403 }
      ),
    };
  }

  return { ok: true, staff: ctx.staff };
}
