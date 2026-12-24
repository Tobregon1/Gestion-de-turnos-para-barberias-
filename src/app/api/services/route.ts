import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import { services } from "@/db/schema";
import { requireStaff } from "@/lib/auth";
import { serviceSchema } from "@/lib/validations";
import { serializeService } from "@/lib/serializers";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireStaff();
  if (!auth.ok) return auth.response;

  if (!isDatabaseConfigured || !db) {
    return NextResponse.json({ mode: "localstorage", data: [] });
  }

  try {
    const rows = await db
      .select()
      .from(services)
      .orderBy(asc(services.createdAt));
    return NextResponse.json({
      mode: "postgres",
      data: rows.map(serializeService),
    });
  } catch (error) {
    console.error("GET /api/services error:", error);
    return NextResponse.json(
      { error: "Error al consultar servicios" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const auth = await requireStaff({ adminOnly: true });
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = serviceSchema.safeParse(body);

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
      .insert(services)
      .values({
        name: parsed.data.name,
        priceArs: String(parsed.data.priceArs),
        durationMinutes: parsed.data.durationMinutes,
        active: parsed.data.active ?? true,
      })
      .returning();

    return NextResponse.json(
      { mode: "postgres", data: serializeService(created) },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/services error:", error);
    return NextResponse.json(
      { error: "Error interno al crear el servicio" },
      { status: 500 }
    );
  }
}
