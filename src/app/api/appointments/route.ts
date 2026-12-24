import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import { appointments } from "@/db/schema";
import { appointmentSchema } from "@/lib/validations";
import { serializeAppointment } from "@/lib/serializers";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isDatabaseConfigured || !db) {
    return NextResponse.json({ mode: "localstorage", data: [] });
  }

  try {
    const rows = await db
      .select()
      .from(appointments)
      .orderBy(asc(appointments.appointmentDate), asc(appointments.startTime));

    return NextResponse.json({
      mode: "postgres",
      data: rows.map(serializeAppointment),
    });
  } catch (error) {
    console.error("GET /api/appointments error:", error);
    return NextResponse.json(
      { error: "Error al consultar turnos" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = appointmentSchema.safeParse(body);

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
      .insert(appointments)
      .values({
        clientId: parsed.data.clientId,
        barberId: parsed.data.barberId,
        serviceId: parsed.data.serviceId,
        appointmentDate: parsed.data.appointmentDate,
        startTime: parsed.data.startTime,
        priceArs: String(parsed.data.priceArs),
        paymentMethod: parsed.data.paymentMethod,
        notes: parsed.data.notes || null,
      })
      .returning();

    return NextResponse.json(
      { mode: "postgres", data: serializeAppointment(created) },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/appointments error:", error);
    return NextResponse.json(
      { error: "Error interno al crear el turno" },
      { status: 500 }
    );
  }
}
