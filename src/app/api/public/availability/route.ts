import { NextResponse } from "next/server";
import { z } from "zod";
import { isDatabaseConfigured, pool } from "@/db";
import {
  BookedInterval,
  computeAvailabilitySlots,
  DEFAULT_SHOP_SETTINGS,
  getShopNow,
  isClosedDate,
  type BarberBlockEntry,
  type ShopScheduleSettings,
  timeToMinutes,
} from "@/lib/booking";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida"),
  serviceId: z.string().uuid("Servicio inválido"),
  barberId: z.union([z.literal("any"), z.string().uuid("Barbero inválido")]),
  excludeAppointmentId: z.string().uuid().optional(),
});

interface RawAvailabilityPayload {
  settings: ShopScheduleSettings | null;
  dayBlocks: BarberBlockEntry[];
  service: { id: string; durationMinutes: number } | null;
  activeBarberIds: string[];
  dayAppointments: {
    id: string;
    barberId: string | null;
    startTime: string;
    durationMinutes: number | null;
  }[];
}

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

  if (!isDatabaseConfigured || !pool) {
    return NextResponse.json({
      mode: "localstorage",
      date,
      closed: isClosedDate(date),
      slots: [],
    });
  }

  try {
    // Una sola consulta SQL sobre 1 sola conexión para calcular disponibilidad
    const { rows } = await pool.query<{ payload: RawAvailabilityPayload }>(
      `
      SELECT json_build_object(
        'settings', (
          SELECT json_build_object(
            'shopName', ss.shop_name,
            'shopPhone', ss.shop_phone,
            'shopAddress', ss.shop_address,
            'slotIntervalMinutes', ss.slot_interval_minutes,
            'minLeadMinutesToday', ss.min_lead_minutes_today,
            'maxAdvanceDays', ss.max_advance_days,
            'cancellationHoursBefore', ss.cancellation_hours_before,
            'depositEnabled', ss.deposit_enabled,
            'depositType', ss.deposit_type,
            'depositValue', ss.deposit_value::double precision,
            'weeklySchedule', ss.weekly_schedule
          )
          FROM public.shop_settings ss
          WHERE ss.id = 'default'
          LIMIT 1
        ),
        'dayBlocks', COALESCE((
          SELECT json_agg(
            json_build_object(
              'id', bb.id,
              'barberId', bb.barber_id,
              'blockDate', bb.block_date,
              'startTime', bb.start_time,
              'endTime', bb.end_time,
              'reason', bb.reason
            )
          )
          FROM public.barber_blocks bb
          WHERE bb.block_date = $1
        ), '[]'::json),
        'service', (
          SELECT json_build_object(
            'id', s.id,
            'durationMinutes', s.duration_minutes
          )
          FROM public.services s
          WHERE s.id = $2::uuid AND s.active = true
          LIMIT 1
        ),
        'activeBarberIds', COALESCE((
          SELECT json_agg(b.id)
          FROM public.barbers b
          WHERE b.active = true
        ), '[]'::json),
        'dayAppointments', COALESCE((
          SELECT json_agg(
            json_build_object(
              'id', a.id,
              'barberId', a.barber_id,
              'startTime', a.start_time,
              'durationMinutes', s.duration_minutes
            )
          )
          FROM public.appointments a
          LEFT JOIN public.services s ON a.service_id = s.id
          WHERE a.appointment_date = $1
            AND a.status <> 'cancelado'
        ), '[]'::json)
      ) AS payload
      `,
      [date, serviceId]
    );

    const payload = rows[0]?.payload;
    if (!payload?.service) {
      return NextResponse.json(
        { error: "Servicio no encontrado o inactivo" },
        { status: 404 }
      );
    }

    const settings = payload.settings ?? DEFAULT_SHOP_SETTINGS;
    const dayBlocks = payload.dayBlocks ?? [];
    const bookedIntervals: BookedInterval[] = (payload.dayAppointments ?? [])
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
      serviceDurationMinutes: payload.service.durationMinutes,
      activeBarberIds: payload.activeBarberIds ?? [],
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
