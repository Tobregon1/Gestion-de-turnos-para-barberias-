import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import { barbers, cashMovements } from "@/db/schema";
import { requireStaff } from "@/lib/auth";
import { commissionPayoutSchema } from "@/lib/validations";
import { serializeCashMovement } from "@/lib/serializers";

export async function POST(req: Request) {
  const auth = await requireStaff({ adminOnly: true });
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = commissionPayoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Datos inválidos" },
        { status: 400 }
      );
    }

    if (!isDatabaseConfigured || !db) {
      return NextResponse.json({ mode: "localstorage" });
    }

    const [barber] = await db
      .select({ id: barbers.id, name: barbers.name })
      .from(barbers)
      .where(eq(barbers.id, parsed.data.barberId))
      .limit(1);

    if (!barber) {
      return NextResponse.json(
        { error: "Barbero no encontrado" },
        { status: 404 }
      );
    }

    const [created] = await db
      .insert(cashMovements)
      .values({
        type: "egreso",
        category: "comision",
        amountArs: String(parsed.data.amountArs),
        paymentMethod: parsed.data.paymentMethod,
        description: `Liquidación comisión: ${barber.name} (${parsed.data.periodLabel})`,
        barberId: barber.id,
      })
      .returning();

    return NextResponse.json(
      { mode: "postgres", data: serializeCashMovement(created) },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/commissions/payout error:", error);
    return NextResponse.json(
      { error: "Error al registrar liquidación de comisión" },
      { status: 500 }
    );
  }
}
