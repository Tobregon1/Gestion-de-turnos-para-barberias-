import { sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  text,
  integer,
  numeric,
  boolean,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
  check,
} from "drizzle-orm/pg-core";

export interface ScheduleTimeBlock {
  start: string; // HH:mm
  end: string; // HH:mm
}

export interface WeeklyScheduleDay {
  day: number; // 0 = Domingo ... 6 = Sábado
  open: boolean;
  blocks: ScheduleTimeBlock[];
}

export const DEFAULT_WEEKLY_SCHEDULE: WeeklyScheduleDay[] = [
  { day: 0, open: false, blocks: [] },
  { day: 1, open: true, blocks: [{ start: "09:00", end: "20:00" }] },
  { day: 2, open: true, blocks: [{ start: "09:00", end: "20:00" }] },
  { day: 3, open: true, blocks: [{ start: "09:00", end: "20:00" }] },
  { day: 4, open: true, blocks: [{ start: "09:00", end: "20:00" }] },
  { day: 5, open: true, blocks: [{ start: "09:00", end: "20:00" }] },
  { day: 6, open: true, blocks: [{ start: "09:00", end: "20:00" }] },
];

export const barbers = pgTable(
  "barbers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    specialty: text("specialty").default("Corte y Barba").notNull(),
    phone: text("phone"),
    commissionPct: integer("commission_pct").default(50).notNull(),
    active: boolean("active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    check(
      "barbers_commission_pct_check",
      sql`${t.commissionPct} >= 0 AND ${t.commissionPct} <= 100`
    ),
  ]
).enableRLS();

export const services = pgTable(
  "services",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    priceArs: numeric("price_ars", { precision: 12, scale: 2 }).notNull(),
    durationMinutes: integer("duration_minutes").default(30).notNull(),
    active: boolean("active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    check("services_price_ars_check", sql`${t.priceArs} >= 0`),
    check("services_duration_minutes_check", sql`${t.durationMinutes} >= 5`),
  ]
).enableRLS();

export const clients = pgTable("clients", {
  id: uuid("id").defaultRandom().primaryKey(),
  fullName: text("full_name").notNull(),
  phone: text("phone").notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
}).enableRLS();

export const products = pgTable(
  "products",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    priceArs: numeric("price_ars", { precision: 12, scale: 2 }).notNull(),
    stock: integer("stock").default(0).notNull(),
    active: boolean("active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    check("products_price_ars_check", sql`${t.priceArs} >= 0`),
    check("products_stock_check", sql`${t.stock} >= 0`),
  ]
).enableRLS();

export const shopSettings = pgTable(
  "shop_settings",
  {
    id: text("id").default("default").primaryKey(),
    shopName: text("shop_name").default("Barber Club").notNull(),
    shopPhone: text("shop_phone").default("").notNull(),
    shopAddress: text("shop_address").default("").notNull(),
    slotIntervalMinutes: integer("slot_interval_minutes").default(30).notNull(),
    minLeadMinutesToday: integer("min_lead_minutes_today").default(15).notNull(),
    maxAdvanceDays: integer("max_advance_days").default(30).notNull(),
    cancellationHoursBefore: integer("cancellation_hours_before")
      .default(2)
      .notNull(),
    depositEnabled: boolean("deposit_enabled").default(false).notNull(),
    depositType: text("deposit_type").default("percentage").notNull(),
    depositValue: numeric("deposit_value", { precision: 12, scale: 2 })
      .default("30")
      .notNull(),
    weeklySchedule: jsonb("weekly_schedule")
      .$type<WeeklyScheduleDay[]>()
      .default(DEFAULT_WEEKLY_SCHEDULE)
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    check(
      "shop_settings_slot_interval_check",
      sql`${t.slotIntervalMinutes} IN (15, 20, 30, 45, 60)`
    ),
    check(
      "shop_settings_deposit_type_check",
      sql`${t.depositType} IN ('percentage', 'fixed')`
    ),
    check("shop_settings_deposit_value_check", sql`${t.depositValue} >= 0`),
  ]
).enableRLS();

export const barberBlocks = pgTable(
  "barber_blocks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    barberId: uuid("barber_id").references(() => barbers.id, {
      onDelete: "cascade",
    }),
    blockDate: text("block_date").notNull(), // YYYY-MM-DD
    startTime: text("start_time"), // HH:mm — null = día completo
    endTime: text("end_time"), // HH:mm
    reason: text("reason").default("Bloqueado").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("barber_blocks_date_idx").on(t.blockDate),
    index("barber_blocks_barber_date_idx").on(t.barberId, t.blockDate),
  ]
).enableRLS();

export const staffProfiles = pgTable(
  "staff_profiles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    username: text("username").notNull(),
    passwordHash: text("password_hash").notNull(),
    email: text("email"),
    fullName: text("full_name").notNull(),
    role: text("role").default("barber").notNull(), // admin | barber
    barberId: uuid("barber_id").references(() => barbers.id, {
      onDelete: "set null",
    }),
    active: boolean("active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("staff_profiles_username_uidx").on(t.username),
    index("staff_profiles_barber_id_idx").on(t.barberId),
    check("staff_profiles_role_check", sql`${t.role} IN ('admin', 'barber')`),
  ]
).enableRLS();

export const appointments = pgTable(
  "appointments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clientId: uuid("client_id").references(() => clients.id, {
      onDelete: "set null",
    }),
    barberId: uuid("barber_id").references(() => barbers.id, {
      onDelete: "set null",
    }),
    serviceId: uuid("service_id").references(() => services.id, {
      onDelete: "set null",
    }),
    appointmentDate: text("appointment_date").notNull(), // YYYY-MM-DD
    startTime: text("start_time").notNull(), // HH:mm
    status: text("status").default("pendiente").notNull(), // pendiente | confirmado | completado | cancelado
    priceArs: numeric("price_ars", { precision: 12, scale: 2 }).notNull(),
    paymentMethod: text("payment_method").default("efectivo").notNull(),
    notes: text("notes"),
    manageToken: text("manage_token"),
    depositAmountArs: numeric("deposit_amount_ars", { precision: 12, scale: 2 })
      .default("0")
      .notNull(),
    depositStatus: text("deposit_status").default("no_requerido").notNull(), // no_requerido | pendiente | pagado | reembolsado
    mpPreferenceId: text("mp_preference_id"),
    mpPaymentId: text("mp_payment_id"),
    extrasArs: numeric("extras_ars", { precision: 12, scale: 2 })
      .default("0")
      .notNull(),
    extrasSummary: text("extras_summary"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("appointments_client_id_idx").on(t.clientId),
    index("appointments_barber_id_idx").on(t.barberId),
    index("appointments_service_id_idx").on(t.serviceId),
    index("appointments_date_time_idx").on(t.appointmentDate, t.startTime),
    uniqueIndex("appointments_barber_date_time_active_uidx")
      .on(t.barberId, t.appointmentDate, t.startTime)
      .where(sql`${t.status} <> 'cancelado'`),
    uniqueIndex("appointments_manage_token_uidx")
      .on(t.manageToken)
      .where(sql`${t.manageToken} IS NOT NULL`),
    check(
      "appointments_status_check",
      sql`${t.status} IN ('pendiente', 'confirmado', 'completado', 'cancelado')`
    ),
    check(
      "appointments_payment_method_check",
      sql`${t.paymentMethod} IN ('efectivo', 'transferencia', 'mercado_pago', 'tarjeta')`
    ),
    check("appointments_price_ars_check", sql`${t.priceArs} >= 0`),
    check(
      "appointments_deposit_status_check",
      sql`${t.depositStatus} IN ('no_requerido', 'pendiente', 'pagado', 'reembolsado')`
    ),
  ]
).enableRLS();

export const cashMovements = pgTable(
  "cash_movements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    type: text("type").notNull(), // ingreso | egreso
    category: text("category").default("general").notNull(), // turno | sena | producto | comision | general
    amountArs: numeric("amount_ars", { precision: 12, scale: 2 }).notNull(),
    paymentMethod: text("payment_method").default("efectivo").notNull(),
    description: text("description").notNull(),
    appointmentId: uuid("appointment_id").references(() => appointments.id, {
      onDelete: "set null",
    }),
    barberId: uuid("barber_id").references(() => barbers.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("cash_movements_appointment_id_idx").on(t.appointmentId),
    index("cash_movements_barber_id_idx").on(t.barberId),
    index("cash_movements_created_at_idx").on(t.createdAt),
    check(
      "cash_movements_type_check",
      sql`${t.type} IN ('ingreso', 'egreso')`
    ),
    check(
      "cash_movements_category_check",
      sql`${t.category} IN ('turno', 'sena', 'producto', 'comision', 'general')`
    ),
    check("cash_movements_amount_ars_check", sql`${t.amountArs} > 0`),
    check(
      "cash_movements_payment_method_check",
      sql`${t.paymentMethod} IN ('efectivo', 'transferencia', 'mercado_pago', 'tarjeta')`
    ),
  ]
).enableRLS();
