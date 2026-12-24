import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import { barbers } from "@/db/schema";
import { requireStaff } from "@/lib/auth";
import { barberSchema } from "@/lib/validations";
import { serializeBarber } from "@/lib/serializers";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireStaff();
  if (!auth.ok) return auth.response;

  if (!isDatabaseConfigured || !db) {
    return NextResponse.json({ mode: "localstorage", data: [] });
  }

  try {
    const rows = await db.select().from(barbers).orderBy(asc(barbers.createdAt));
    return NextResponse.json({
      mode: "postgres",
      data: rows.map(serializeBarber),
    });
  } catch (error) {
    console.error("GET /api/barbers error:", error);
    return NextResponse.json(
      { error: "Error al consultar barberos" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const auth = await requireStaff({ adminOnly: true });
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = barberSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Datos inválidos" },
        { status: 400 }
      );
    }

    if (!isDatabaseConfigured || !db) {
      return NextResponse.json({ mode: "localstorage" });
    }

    const [created] = await db
      .insert(barbers)
      .values({
        name: parsed.data.name,
        specialty: parsed.data.specialty,
        phone: parsed.data.phone || null,
        commissionPct: parsed.data.commissionPct,
        active: parsed.data.active ?? true,
      })
      .returning();

    return NextResponse.json(
      { mode: "postgres", data: serializeBarber(created) },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/barbers error:", error);
    return NextResponse.json(
      { error: "Error interno al crear el barbero" },
      { status: 500 }
    );
  }
}
