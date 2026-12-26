import { NextResponse } from "next/server";
import { isDatabaseConfigured, pool } from "@/db";
import {
  DEFAULT_SHOP_SETTINGS,
  getShopNow,
  type ShopScheduleSettings,
} from "@/lib/booking";
import { isMercadoPagoConfigured } from "@/lib/mercadopago";

export const dynamic = "force-dynamic";

interface RawBookingOptions {
  settings: ShopScheduleSettings | null;
  blockedDates: string[];
  services: {
    id: string;
    name: string;
    priceArs: number;
    durationMinutes: number;
  }[];
  barbers: {
    id: string;
    name: string;
    specialty: string;
  }[];
}

export async function GET() {
  const { dateISO: todayISO } = getShopNow();

  if (!isDatabaseConfigured || !pool) {
    return NextResponse.json({
      mode: "localstorage",
      todayISO,
      settings: DEFAULT_SHOP_SETTINGS,
      mercadoPagoReady: isMercadoPagoConfigured(),
      blockedDates: [],
      services: [],
      barbers: [],
    });
  }

  try {
    const { rows } = await pool.query<{ payload: RawBookingOptions }>(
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
        'blockedDates', COALESCE((
          SELECT json_agg(DISTINCT bb.block_date)
          FROM public.barber_blocks bb
          WHERE bb.block_date >= $1
            AND bb.barber_id IS NULL
            AND bb.start_time IS NULL
        ), '[]'::json),
        'services', COALESCE((
          SELECT json_agg(
            json_build_object(
              'id', s.id,
              'name', s.name,
              'priceArs', s.price_ars::double precision,
              'durationMinutes', s.duration_minutes
            ) ORDER BY s.created_at ASC
          )
          FROM public.services s
          WHERE s.active = true
        ), '[]'::json),
        'barbers', COALESCE((
          SELECT json_agg(
            json_build_object(
              'id', b.id,
              'name', b.name,
              'specialty', b.specialty
            ) ORDER BY b.created_at ASC
          )
          FROM public.barbers b
          WHERE b.active = true
        ), '[]'::json)
      ) AS payload
      `,
      [todayISO]
    );

    const payload = rows[0]?.payload;

    return NextResponse.json(
      {
        mode: "postgres",
        todayISO,
        settings: payload?.settings ?? DEFAULT_SHOP_SETTINGS,
        mercadoPagoReady: isMercadoPagoConfigured(),
        blockedDates: payload?.blockedDates ?? [],
        services: payload?.services ?? [],
        barbers: payload?.barbers ?? [],
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=15, stale-while-revalidate=60",
        },
      }
    );
  } catch (error) {
    console.error("GET /api/public/booking-options error:", error);
    return NextResponse.json(
      { error: "No se pudieron cargar los servicios y barberos disponibles" },
      { status: 500 }
    );
  }
}
