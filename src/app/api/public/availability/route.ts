import { NextResponse } from "next/server";
import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db, isDatabaseConfigured } from "@/db";
import { appointments, barbers, services } from "@/db/schema";
import {
  BookedInterval,
  computeAvailabilitySlots,
  getShopNow,
  isClosedDate,
  timeToMinutes,
} from "@/lib/booking";
import { getBlocksForDate, getLiveShopSettings } from "@/lib/settings-server";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida"),
  serviceId: z.string().uuid("Servicio inválido"),
  barberId: z.union([z.literal("any"), z.string().uuid("Barbero inválido")]),
  excludeAppointmentId: z.string().uuid().optional(),
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const parsed = querySchema.safeParse({
    date: searchParams.get("date") ?? "",
    serviceId: searchParams.get("serviceId") ?? "",
    barberId: searchParams.get("barberId") ?? "any",
    excludeAppointmentId: searchParams.get("excludeAppointmentId") || undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Parámetros inválidos", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { date, serviceId, barberId, excludeAppointmentId } = parsed.data;

  if (!isDatabaseConfigured || !db) {
    return NextResponse.json({
      mode: "localstorage",
      date,
      closed: isClosedDate(date),
      slots: [],
    });
  }

  try {
    const [settings, dayBlocks, serviceRows, activeBarberRows, dayAppointments] =
      await Promise.all([
        getLiveShopSettings(),
        getBlocksForDate(date),
        db
          .select({
            id: services.id,
            durationMinutes: services.durationMinutes,
          })
          .from(services)
          .where(and(eq(services.id, serviceId), eq(services.active, true)))
          .limit(1),
        db
          .select({ id: barbers.id })
          .from(barbers)
          .where(eq(barbers.active, true)),
        db
          .select({
            id: appointments.id,
            barberId: appointments.barberId,
            startTime: appointments.startTime,
            durationMinutes: services.durationMinutes,
          })
          .from(appointments)
          .leftJoin(services, eq(appointments.serviceId, services.id))
          .where(
            and(
              eq(appointments.appointmentDate, date),
              ne(appointments.status, "cancelado")
            )
          ),
      ]);

    const service = serviceRows[0];
    if (!service) {
      return NextResponse.json(
        { error: "Servicio no encontrado o inactivo" },
        { status: 404 }
      );
    }

    const activeBarberIds = activeBarberRows.map((b) => b.id);
    const bookedIntervals: BookedInterval[] = dayAppointments
      .filter((row) => !excludeAppointmentId || row.id !== excludeAppointmentId)
      .map((row) => {
        const startMinutes = timeToMinutes(row.startTime);
        const duration = row.durationMinutes ?? 30;
        return {
          barberId: row.barberId,
          startMinutes,
          endMinutes: startMinutes + duration,
        };
      });

    const closed = isClosedDate(date, settings.weeklySchedule, dayBlocks);
    const slots = computeAvailabilitySlots({
      dateISO: date,
      serviceDurationMinutes: service.durationMinutes,
      activeBarberIds,
      selectedBarberId: barberId,
      bookedIntervals,
      blocks: dayBlocks,
      settings,
      now: getShopNow(),
    });

    return NextResponse.json({
      mode: "postgres",
      date,
      closed,
      slots: slots.map(({ time, available, period }) => ({
        time,
        available,
        period,
      })),
    });
  } catch (error) {
    console.error("GET /api/public/availability error:", error);
    return NextResponse.json(
      { error: "Error al consultar horarios disponibles" },
      { status: 500 }
    );
  }
}
