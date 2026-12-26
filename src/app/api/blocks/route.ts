import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import { barberBlocks } from "@/db/schema";
import { requireStaff } from "@/lib/auth";
import { barberBlockSchema } from "@/lib/validations";
import { serializeBarberBlock } from "@/lib/serializers";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireStaff({ adminOnly: true });
  if (!auth.ok) return auth.response;

  if (!isDatabaseConfigured || !db) {
    return NextResponse.json({ mode: "localstorage", data: [] });
  }

  try {
    const rows = await db
      .select()
      .from(barberBlocks)
      .orderBy(asc(barberBlocks.blockDate), asc(barberBlocks.startTime));
    return NextResponse.json({
      mode: "postgres",
      data: rows.map(serializeBarberBlock),
    });
  } catch (error) {
    console.error("GET /api/blocks error:", error);
    return NextResponse.json(
      { error: "Error al consultar bloqueos" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const auth = await requireStaff({ adminOnly: true });
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = barberBlockSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Datos inválidos" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if ((d.startTime && !d.endTime) || (!d.startTime && d.endTime)) {
      return NextResponse.json(
        {
          error:
            "Indicá hora de inicio y fin, o dejá ambas vacías para bloquear el día completo.",
        },
        { status: 400 }
      );
    }
    if (d.startTime && d.endTime && d.endTime <= d.startTime) {
      return NextResponse.json(
        { error: "La hora de fin debe ser posterior a la hora de inicio." },
        { status: 400 }
      );
    }

    // Si es barbero no admin, solo puede bloquear su propia agenda
    if (auth.staff && auth.staff.role === "barber") {
      if (!auth.staff.barberId || d.barberId !== auth.staff.barberId) {
        return NextResponse.json(
          { error: "Solo podés cargar bloqueos sobre tu propia agenda." },
          { status: 403 }
        );
      }
    }

    if (!isDatabaseConfigured || !db) {
      return NextResponse.json({ mode: "localstorage" });
    }

    const [created] = await db
      .insert(barberBlocks)
      .values({
        barberId: d.barberId ?? null,
        blockDate: d.blockDate,
        startTime: d.startTime ?? null,
        endTime: d.endTime ?? null,
        reason: d.reason,
      })
      .returning();

    return NextResponse.json(
      { mode: "postgres", data: serializeBarberBlock(created) },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/blocks error:", error);
    return NextResponse.json(
      { error: "Error al crear bloqueo" },
      { status: 500 }
    );
  }
}
