import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import { staffProfiles } from "@/db/schema";
import { requireStaff } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { createStaffSchema } from "@/lib/validations";
import { serializeStaffProfile } from "@/lib/serializers";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireStaff({ adminOnly: true });
  if (!auth.ok) return auth.response;

  if (!isDatabaseConfigured || !db) {
    return NextResponse.json({ mode: "localstorage", data: [] });
  }

  const rows = await db
    .select()
    .from(staffProfiles)
    .orderBy(asc(staffProfiles.createdAt));

  return NextResponse.json({
    mode: "postgres",
    data: rows.map(serializeStaffProfile),
  });
}

export async function POST(req: Request) {
  const auth = await requireStaff({ adminOnly: true });
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = createStaffSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Datos inválidos" },
        { status: 400 }
      );
    }

    if (!isDatabaseConfigured || !db) {
      return NextResponse.json({ mode: "localstorage" });
    }

    const passwordHash = hashPassword(parsed.data.password);

    const [created] = await db
      .insert(staffProfiles)
      .values({
        username: parsed.data.username,
        passwordHash,
        fullName: parsed.data.fullName,
        role: parsed.data.role,
        barberId: parsed.data.barberId ?? null,
        active: true,
      })
      .returning();

    return NextResponse.json(
      { mode: "postgres", data: serializeStaffProfile(created) },
      { status: 201 }
    );
  } catch (error: unknown) {
    const pgCode =
      typeof error === "object" && error !== null && "code" in error
        ? String((error as { code?: unknown }).code)
        : "";
    if (pgCode === "23505") {
      return NextResponse.json(
        { error: "Ese nombre de usuario ya existe" },
        { status: 409 }
      );
    }
    console.error("POST /api/staff error:", error);
    return NextResponse.json(
      { error: "Error al crear usuario del equipo" },
      { status: 500 }
    );
  }
}
