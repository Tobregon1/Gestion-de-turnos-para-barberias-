import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import { cashMovements } from "@/db/schema";
import { cashMovementSchema } from "@/lib/validations";
import { serializeCashMovement } from "@/lib/serializers";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isDatabaseConfigured || !db) {
    return NextResponse.json({ mode: "localstorage", data: [] });
  }

  try {
    const rows = await db
      .select()
      .from(cashMovements)
      .orderBy(desc(cashMovements.createdAt));
    return NextResponse.json({
      mode: "postgres",
      data: rows.map(serializeCashMovement),
    });
  } catch (error) {
    console.error("GET /api/cash-movements error:", error);
    return NextResponse.json(
      { error: "Error al consultar movimientos de caja" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = cashMovementSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    if (!isDatabaseConfigured || !db) {
      return NextResponse.json({
        mode: "localstorage",
        message: "Sin DATABASE_URL: guardado en LocalStorage del navegador.",
      });
    }

    const [created] = await db
      .insert(cashMovements)
      .values({
        type: parsed.data.type,
        amountArs: String(parsed.data.amountArs),
        paymentMethod: parsed.data.paymentMethod,
        description: parsed.data.description,
      })
      .returning();

    return NextResponse.json(
      { mode: "postgres", data: serializeCashMovement(created) },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/cash-movements error:", error);
    return NextResponse.json(
      { error: "Error interno al registrar movimiento de caja" },
      { status: 500 }
    );
  }
}
