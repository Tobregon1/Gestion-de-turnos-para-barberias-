import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import { staffProfiles } from "@/db/schema";
import { createClient, isSupabaseAuthConfigured } from "@/lib/supabase/server";
import { serializeStaffProfile } from "@/lib/serializers";
import type { StaffRole } from "@/lib/validations";

export interface StaffSession {
  id: string;
  email: string;
  fullName: string;
  role: StaffRole;
  barberId: string | null;
  active: boolean;
}

export type AuthCheckResult =
  | { ok: true; staff: StaffSession | null }
  | { ok: false; response: NextResponse };

export async function getAuthenticatedStaff(): Promise<{
  authenticated: boolean;
  email: string | null;
  userId: string | null;
  staff: StaffSession | null;
  needsInitialSetup: boolean;
}> {
  if (!isSupabaseAuthConfigured()) {
    return {
      authenticated: true,
      email: null,
      userId: null,
      staff: {
        id: "local-admin",
        email: "local@barberclub",
        fullName: "Administrador Local",
        role: "admin",
        barberId: null,
        active: true,
      },
      needsInitialSetup: false,
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = error ? null : data?.claims;

  const userId = typeof claims?.sub === "string" ? claims.sub : null;
  const email =
    typeof claims?.email === "string" ? claims.email.toLowerCase() : null;

  if (!isDatabaseConfigured || !db) {
    return {
      authenticated: Boolean(userId),
      email,
      userId,
      staff: userId
        ? {
            id: userId,
            email: email ?? "",
            fullName: email?.split("@")[0] ?? "Administrador",
            role: "admin",
            barberId: null,
            active: true,
          }
        : null,
      needsInitialSetup: false,
    };
  }

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(staffProfiles);

  const needsInitialSetup = count === 0;

  if (!userId || !email) {
    return {
      authenticated: false,
      email: null,
      userId: null,
      staff: null,
      needsInitialSetup,
    };
  }

  // Buscar perfil existente por id o por email pre-invitado
  const [byId] = await db
    .select()
    .from(staffProfiles)
    .where(eq(staffProfiles.id, userId))
    .limit(1);

  if (byId) {
    return {
      authenticated: true,
      email,
      userId,
      staff: byId.active ? serializeStaffProfile(byId) : null,
      needsInitialSetup: false,
    };
  }

  const [byEmail] = await db
    .select()
    .from(staffProfiles)
    .where(eq(staffProfiles.email, email))
    .limit(1);

  if (byEmail) {
    // Vincular el ID real de Supabase Auth a la invitación previa por email
    const [linked] = await db
      .update(staffProfiles)
      .set({ id: userId })
      .where(eq(staffProfiles.email, email))
      .returning();
    return {
      authenticated: true,
      email,
      userId,
      staff: linked?.active ? serializeStaffProfile(linked) : null,
      needsInitialSetup: false,
    };
  }

  // Si todavía no hay ningún usuario en staff_profiles, el primer usuario verificado pasa a ser admin
  if (needsInitialSetup) {
    const bootstrapped = await db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtext('barber_club_first_admin'))`
      );
      const [{ total }] = await tx
        .select({ total: sql<number>`count(*)::int` })
        .from(staffProfiles);

      if (total > 0) return null;

      const defaultName =
        typeof claims?.user_metadata === "object" &&
        claims.user_metadata !== null &&
        "full_name" in claims.user_metadata &&
        typeof (claims.user_metadata as { full_name?: unknown }).full_name ===
          "string"
          ? String((claims.user_metadata as { full_name: string }).full_name).trim() ||
            email.split("@")[0]
          : email.split("@")[0];

      const [created] = await tx
        .insert(staffProfiles)
        .values({
          id: userId,
          email,
          fullName: defaultName,
          role: "admin",
          active: true,
        })
        .returning();
      return created;
    });

    if (bootstrapped) {
      return {
        authenticated: true,
        email,
        userId,
        staff: serializeStaffProfile(bootstrapped),
        needsInitialSetup: false,
      };
    }
  }

  return {
    authenticated: true,
    email,
    userId,
    staff: null,
    needsInitialSetup: false,
  };
}

export async function requireStaff(options?: {
  adminOnly?: boolean;
}): Promise<AuthCheckResult> {
  if (!isSupabaseAuthConfigured()) {
    return { ok: true, staff: null };
  }

  const ctx = await getAuthenticatedStaff();

  if (!ctx.authenticated) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "No autenticado. Iniciá sesión para continuar." },
        { status: 401 }
      ),
    };
  }

  if (!ctx.staff) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            "Tu cuenta no está habilitada para acceder al panel. Pedile al dueño que te agregue en Configuración.",
        },
        { status: 403 }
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
