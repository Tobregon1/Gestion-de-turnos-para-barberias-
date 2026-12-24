import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import { staffProfiles } from "@/db/schema";
import { hashPassword } from "@/lib/password";
import {
  getSessionCookieOptions,
  isHttpsRequest,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from "@/lib/session";
import { setupAdminSchema } from "@/lib/validations";
import { serializeStaffProfile } from "@/lib/serializers";

export async function POST(req: Request) {
  if (!isDatabaseConfigured || !db) {
    return NextResponse.json(
      { error: "Base de datos no configurada" },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const parsed = setupAdminSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Datos inválidos" },
        { status: 400 }
      );
    }

    const { fullName, username, password } = parsed.data;
    const passwordHash = hashPassword(password);

    const created = await db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtext('barber_club_first_admin'))`
      );
      const [{ total }] = await tx
        .select({ total: sql<number>`count(*)::int` })
        .from(staffProfiles);

      if (total > 0) {
        return null;
      }

      const [row] = await tx
        .insert(staffProfiles)
        .values({
          username,
          passwordHash,
          fullName,
          role: "admin",
          active: true,
        })
        .returning();

      return row;
    });

    if (!created) {
      return NextResponse.json(
        {
          error:
            "Ya existe un administrador configurado. Iniciá sesión con tu usuario y contraseña.",
        },
        { status: 403 }
      );
    }

    const staff = serializeStaffProfile(created);
    const token = await signSessionToken({
      sub: staff.id,
      username: staff.username,
      role: staff.role,
    });

    const response = NextResponse.json({ ok: true, staff }, { status: 201 });
    response.cookies.set(
      SESSION_COOKIE_NAME,
      token,
      getSessionCookieOptions(isHttpsRequest(req))
    );
    return response;
  } catch (error) {
    console.error("POST /api/auth/setup error:", error);
    return NextResponse.json(
      { error: "No se pudo crear la cuenta inicial" },
      { status: 500 }
    );
  }
}
