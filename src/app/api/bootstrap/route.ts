import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { isDatabaseConfigured, pool } from "@/db";
import { DEFAULT_WEEKLY_SCHEDULE, type WeeklyScheduleDay } from "@/db/schema";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/session";
import { isMercadoPagoConfigured } from "@/lib/mercadopago";

export const dynamic = "force-dynamic";

interface RawBootstrapPayload {
  currentStaff: {
    id: string;
    username: string;
    fullName: string;
    role: "admin" | "barber";
    barberId: string | null;
    active: boolean;
  } | null;
  barbers: {
    id: string;
    name: string;
    specialty: string;
    phone: string;
    commissionPct: number;
    active: boolean;
  }[];
  services: {
    id: string;
    name: string;
    priceArs: number;
    durationMinutes: number;
    active: boolean;
  }[];
  products: {
    id: string;
    name: string;
    priceArs: number;
    stock: number;
    active: boolean;
  }[];
  clients: {
    id: string;
    fullName: string;
    phone: string;
    notes: string;
  }[];
  appointments: {
    id: string;
    clientId: string;
    barberId: string;
    serviceId: string;
    appointmentDate: string;
    startTime: string;
    status: string;
    priceArs: number;
    paymentMethod: string;
    notes: string;
    manageToken?: string;
    depositAmountArs: number;
    depositStatus: string;
    extrasArs: number;
    extrasSummary: string;
  }[];
  cashMovements: {
    id: string;
    type: string;
    category: string;
    amountArs: number;
    paymentMethod: string;
    description: string;
    appointmentId?: string;
    barberId?: string;
    createdAt: string;
  }[];
  settings: {
    shopName: string;
    shopPhone: string;
    shopAddress: string;
    slotIntervalMinutes: number;
    minLeadMinutesToday: number;
    maxAdvanceDays: number;
    cancellationHoursBefore: number;
    depositEnabled: boolean;
    depositType: "percentage" | "fixed";
    depositValue: number;
    weeklySchedule: WeeklyScheduleDay[];
  } | null;
  blocks: {
    id: string;
    barberId: string | null;
    blockDate: string;
    startTime: string | null;
    endTime: string | null;
    reason: string;
  }[];
  staffList: {
    id: string;
    username: string;
    fullName: string;
    role: "admin" | "barber";
    barberId: string | null;
    active: boolean;
  }[];
}

export async function GET() {
  if (!isDatabaseConfigured || !pool) {
    return NextResponse.json({ mode: "localstorage", data: null });
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  if (!session) {
    return NextResponse.json(
      { error: "No autenticado. Iniciá sesión para continuar." },
      { status: 401 }
    );
  }

  try {
    // Una sola consulta SQL sobre 1 sola conexión para autenticar y traer todo el estado
    const { rows } = await pool.query<{ payload: RawBootstrapPayload }>(
      `
      WITH me AS (
        SELECT id, username, full_name, role, barber_id, active
        FROM public.staff_profiles
        WHERE id = $1::uuid AND active = true
        LIMIT 1
      )
      SELECT json_build_object(
        'currentStaff', (
          SELECT json_build_object(
            'id', m.id,
            'username', m.username,
            'fullName', m.full_name,
            'role', m.role,
            'barberId', m.barber_id,
            'active', m.active
          )
          FROM me m
        ),
        'barbers', CASE WHEN EXISTS (SELECT 1 FROM me) THEN COALESCE((
          SELECT json_agg(
            json_build_object(
              'id', b.id,
              'name', b.name,
              'specialty', b.specialty,
              'phone', COALESCE(b.phone, ''),
              'commissionPct', b.commission_pct,
              'active', b.active
            ) ORDER BY b.created_at ASC
          )
          FROM public.barbers b
        ), '[]'::json) ELSE '[]'::json END,
        'services', CASE WHEN EXISTS (SELECT 1 FROM me) THEN COALESCE((
          SELECT json_agg(
            json_build_object(
              'id', s.id,
              'name', s.name,
              'priceArs', s.price_ars::double precision,
              'durationMinutes', s.duration_minutes,
              'active', s.active
            ) ORDER BY s.created_at ASC
          )
          FROM public.services s
        ), '[]'::json) ELSE '[]'::json END,
        'products', CASE WHEN EXISTS (SELECT 1 FROM me) THEN COALESCE((
          SELECT json_agg(
            json_build_object(
              'id', p.id,
              'name', p.name,
              'priceArs', p.price_ars::double precision,
              'stock', p.stock,
              'active', p.active
            ) ORDER BY p.created_at ASC
          )
          FROM public.products p
        ), '[]'::json) ELSE '[]'::json END,
        'clients', CASE WHEN EXISTS (SELECT 1 FROM me) THEN COALESCE((
          SELECT json_agg(
            json_build_object(
              'id', c.id,
              'fullName', c.full_name,
              'phone', c.phone,
              'notes', COALESCE(c.notes, '')
            ) ORDER BY c.created_at DESC
          )
          FROM public.clients c
        ), '[]'::json) ELSE '[]'::json END,
        'appointments', CASE WHEN EXISTS (SELECT 1 FROM me) THEN COALESCE((
          SELECT json_agg(
            json_build_object(
              'id', a.id,
              'clientId', COALESCE(a.client_id::text, ''),
              'barberId', COALESCE(a.barber_id::text, ''),
              'serviceId', COALESCE(a.service_id::text, ''),
              'appointmentDate', a.appointment_date,
              'startTime', a.start_time,
              'status', a.status,
              'priceArs', a.price_ars::double precision,
              'paymentMethod', a.payment_method,
              'notes', COALESCE(a.notes, ''),
              'manageToken', a.manage_token,
              'depositAmountArs', COALESCE(a.deposit_amount_ars, 0)::double precision,
              'depositStatus', COALESCE(a.deposit_status, 'no_requerido'),
              'extrasArs', COALESCE(a.extras_ars, 0)::double precision,
              'extrasSummary', COALESCE(a.extras_summary, '')
            ) ORDER BY a.appointment_date ASC, a.start_time ASC
          )
          FROM public.appointments a
          WHERE (SELECT m.role FROM me m) = 'admin'
             OR (SELECT m.barber_id FROM me m) IS NULL
             OR a.barber_id = (SELECT m.barber_id FROM me m)
        ), '[]'::json) ELSE '[]'::json END,
        'cashMovements', CASE WHEN (SELECT m.role FROM me m) = 'admin' THEN COALESCE((
          SELECT json_agg(
            json_build_object(
              'id', cm.id,
              'type', cm.type,
              'category', COALESCE(cm.category, 'general'),
              'amountArs', cm.amount_ars::double precision,
              'paymentMethod', cm.payment_method,
              'description', cm.description,
              'appointmentId', cm.appointment_id,
              'barberId', cm.barber_id,
              'createdAt', cm.created_at
            ) ORDER BY cm.created_at DESC
          )
          FROM public.cash_movements cm
        ), '[]'::json) ELSE '[]'::json END,
        'settings', CASE WHEN EXISTS (SELECT 1 FROM me) THEN (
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
        ) ELSE NULL END,
        'blocks', CASE WHEN (SELECT m.role FROM me m) = 'admin' THEN COALESCE((
          SELECT json_agg(
            json_build_object(
              'id', bb.id,
              'barberId', bb.barber_id,
              'blockDate', bb.block_date,
              'startTime', bb.start_time,
              'endTime', bb.end_time,
              'reason', bb.reason
            ) ORDER BY bb.block_date ASC, bb.start_time ASC
          )
          FROM public.barber_blocks bb
        ), '[]'::json) ELSE '[]'::json END,
        'staffList', CASE WHEN (SELECT m.role FROM me m) = 'admin' THEN COALESCE((
          SELECT json_agg(
            json_build_object(
              'id', sp.id,
              'username', sp.username,
              'fullName', sp.full_name,
              'role', sp.role,
              'barberId', sp.barber_id,
              'active', sp.active
            ) ORDER BY sp.created_at ASC
          )
          FROM public.staff_profiles sp
        ), '[]'::json) ELSE '[]'::json END
      ) AS payload
      `,
      [session.sub]
    );

    const payload = rows[0]?.payload;
    if (!payload?.currentStaff) {
      return NextResponse.json(
        { error: "No autenticado. Iniciá sesión para continuar." },
        { status: 401 }
      );
    }

    const settings = payload.settings ?? {
      shopName: "Barber Club",
      shopPhone: "",
      shopAddress: "",
      slotIntervalMinutes: 30,
      minLeadMinutesToday: 15,
      maxAdvanceDays: 30,
      cancellationHoursBefore: 2,
      depositEnabled: false,
      depositType: "percentage" as const,
      depositValue: 30,
      weeklySchedule: DEFAULT_WEEKLY_SCHEDULE,
    };

    return NextResponse.json({
      mode: "postgres",
      data: {
        barbers: payload.barbers,
        services: payload.services,
        products: payload.products,
        clients: payload.clients,
        appointments: payload.appointments,
        cashMovements: payload.cashMovements,
        settings,
        blocks: payload.blocks,
        staffList: payload.staffList,
        currentStaff: payload.currentStaff,
        mercadoPagoReady:
          payload.currentStaff.role === "admin"
            ? isMercadoPagoConfigured()
            : false,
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
