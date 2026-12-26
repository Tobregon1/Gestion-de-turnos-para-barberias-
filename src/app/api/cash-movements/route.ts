import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import { cashMovements } from "@/db/schema";
import { requireStaff } from "@/lib/auth";
import { cashMovementSchema } from "@/lib/validations";
import { serializeCashMovement } from "@/lib/serializers";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireStaff({ adminOnly: true });
  if (!auth.ok) return auth.response;

  if (!isDatabaseConfigured || !db) {
    return NextResponse.json({ mode: "localstorage", data: [] });
  }

  try {
    const linkedBarberId =
      auth.staff && auth.staff.role === "barber" && auth.staff.barberId
        ? auth.staff.barberId
        : null;

    const rows = linkedBarberId
      ? await db
          .select()
          .from(cashMovements)
          .where(eq(cashMovements.barberId, linkedBarberId))
          .orderBy(desc(cashMovements.createdAt))
      : await db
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
  const auth = await requireStaff({ adminOnly: true });
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = cashMovementSchema.safeParse(body);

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
      .insert(cashMovements)
      .values({
        type: parsed.data.type,
        category: parsed.data.category ?? "general",
        amountArs: String(parsed.data.amountArs),
        paymentMethod: parsed.data.paymentMethod,
        description: parsed.data.description,
        barberId: parsed.data.barberId ?? null,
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
