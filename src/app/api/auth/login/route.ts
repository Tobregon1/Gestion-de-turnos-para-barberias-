import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import { staffProfiles } from "@/db/schema";
import { verifyPassword } from "@/lib/password";
import {
  getSessionCookieOptions,
  isHttpsRequest,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from "@/lib/session";
import { loginCredentialsSchema } from "@/lib/validations";
import { serializeStaffProfile } from "@/lib/serializers";

export async function POST(req: Request) {
  if (!isDatabaseConfigured || !db) {
    return NextResponse.json({ ok: true, mode: "localstorage" });
  }

  try {
    const body = await req.json();
    const parsed = loginCredentialsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Usuario o contraseña inválidos" },
        { status: 400 }
      );
    }

    const { username, password } = parsed.data;

    const [row] = await db
      .select()
      .from(staffProfiles)
      .where(eq(staffProfiles.username, username))
      .limit(1);

    if (!row || !row.passwordHash || !verifyPassword(password, row.passwordHash)) {
      return NextResponse.json(
        { error: "Usuario o contraseña incorrectos" },
        { status: 401 }
      );
    }

    if (!row.active) {
      return NextResponse.json(
        { error: "Tu usuario está desactivado. Consultá con el dueño." },
        { status: 403 }
      );
    }

    const staff = serializeStaffProfile(row);
    const token = await signSessionToken({
      sub: staff.id,
      username: staff.username,
      role: staff.role,
    });

    const response = NextResponse.json({ ok: true, staff });
    response.cookies.set(
      SESSION_COOKIE_NAME,
      token,
      getSessionCookieOptions(isHttpsRequest(req))
    );
    return response;
  } catch (error) {
    console.error("POST /api/auth/login error:", error);
    return NextResponse.json(
      { error: "Error al iniciar sesión" },
      { status: 500 }
    );
  }
}
