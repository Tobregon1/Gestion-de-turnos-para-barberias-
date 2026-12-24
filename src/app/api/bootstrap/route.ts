import { NextResponse } from "next/server";
import { asc, desc } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import {
  appointments,
  barbers,
  cashMovements,
  clients,
  services,
} from "@/db/schema";
import {
  serializeAppointment,
  serializeBarber,
  serializeCashMovement,
  serializeClient,
  serializeService,
} from "@/lib/serializers";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isDatabaseConfigured || !db) {
    return NextResponse.json({ mode: "localstorage", data: null });
  }

  try {
    const [barberRows, serviceRows, clientRows, appointmentRows, cashRows] =
      await Promise.all([
        db.select().from(barbers).orderBy(asc(barbers.createdAt)),
        db.select().from(services).orderBy(asc(services.createdAt)),
        db.select().from(clients).orderBy(desc(clients.createdAt)),
        db
          .select()
          .from(appointments)
          .orderBy(asc(appointments.appointmentDate), asc(appointments.startTime)),
        db.select().from(cashMovements).orderBy(desc(cashMovements.createdAt)),
      ]);

    return NextResponse.json({
      mode: "postgres",
      data: {
        barbers: barberRows.map(serializeBarber),
        services: serviceRows.map(serializeService),
        clients: clientRows.map(serializeClient),
        appointments: appointmentRows.map(serializeAppointment),
        cashMovements: cashRows.map(serializeCashMovement),
      },
    });
  } catch (error) {
    console.error("GET /api/bootstrap error:", error);
    return NextResponse.json(
      { error: "Error al cargar datos desde Supabase" },
      { status: 500 }
    );
  }
}
