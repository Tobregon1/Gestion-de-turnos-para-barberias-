import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import { clients } from "@/db/schema";
import { requireStaff } from "@/lib/auth";
import { clientSchema } from "@/lib/validations";
import { serializeClient } from "@/lib/serializers";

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
      .from(clients)
      .orderBy(desc(clients.createdAt));
    return NextResponse.json({
      mode: "postgres",
      data: rows.map(serializeClient),
    });
  } catch (error) {
    console.error("GET /api/clients error:", error);
    return NextResponse.json(
      { error: "Error al consultar clientes" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const auth = await requireStaff();
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = clientSchema.safeParse(body);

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
      .insert(clients)
      .values({
        fullName: parsed.data.fullName,
        phone: parsed.data.phone,
        notes: parsed.data.notes || null,
      })
      .returning();

    return NextResponse.json(
      { mode: "postgres", data: serializeClient(created) },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/clients error:", error);
    return NextResponse.json(
      { error: "Error interno al crear el cliente" },
      { status: 500 }
    );
  }
}
