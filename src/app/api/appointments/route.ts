import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import { appointments } from "@/db/schema";
import { requireStaff } from "@/lib/auth";
import { appointmentSchema } from "@/lib/validations";
import { serializeAppointment } from "@/lib/serializers";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireStaff();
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
          .from(appointments)
          .where(eq(appointments.barberId, linkedBarberId))
          .orderBy(asc(appointments.appointmentDate), asc(appointments.startTime))
      : await db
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
  const auth = await requireStaff();
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = appointmentSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Datos inválidos" },
        { status: 400 }
      );
    }

    if (!isDatabaseConfigured || !db) {
      return NextResponse.json({ mode: "localstorage" });
    }

    const manageToken = crypto.randomBytes(16).toString("hex");
    const effectiveBarberId =
      auth.staff && auth.staff.role === "barber" && auth.staff.barberId
        ? auth.staff.barberId
        : parsed.data.barberId;

    const [created] = await db
      .insert(appointments)
      .values({
        clientId: parsed.data.clientId,
        barberId: effectiveBarberId,
        serviceId: parsed.data.serviceId,
        appointmentDate: parsed.data.appointmentDate,
        startTime: parsed.data.startTime,
        priceArs: String(parsed.data.priceArs),
        paymentMethod: parsed.data.paymentMethod,
        notes: parsed.data.notes || null,
        manageToken,
      })
      .returning();

    return NextResponse.json(
      { mode: "postgres", data: serializeAppointment(created) },
      { status: 201 }
    );
  } catch (error: unknown) {
    const pgCode =
      typeof error === "object" && error !== null && "code" in error
        ? String((error as { code?: unknown }).code)
        : "";
    if (pgCode === "23505") {
      return NextResponse.json(
        { error: "Ese barbero ya tiene un turno en ese horario" },
        { status: 409 }
      );
    }
    console.error("POST /api/appointments error:", error);
    return NextResponse.json(
      { error: "Error interno al crear el turno" },
      { status: 500 }
    );
  }
}
