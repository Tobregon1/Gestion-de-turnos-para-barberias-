import { sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  text,
  integer,
  numeric,
  boolean,
  timestamp,
  index,
  check,
} from "drizzle-orm/pg-core";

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
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("appointments_client_id_idx").on(t.clientId),
    index("appointments_barber_id_idx").on(t.barberId),
    index("appointments_service_id_idx").on(t.serviceId),
    index("appointments_date_time_idx").on(t.appointmentDate, t.startTime),
    check(
      "appointments_status_check",
      sql`${t.status} IN ('pendiente', 'confirmado', 'completado', 'cancelado')`
    ),
    check(
      "appointments_payment_method_check",
      sql`${t.paymentMethod} IN ('efectivo', 'transferencia', 'mercado_pago', 'tarjeta')`
    ),
    check("appointments_price_ars_check", sql`${t.priceArs} >= 0`),
  ]
).enableRLS();

export const cashMovements = pgTable(
  "cash_movements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    type: text("type").notNull(), // ingreso | egreso
    amountArs: numeric("amount_ars", { precision: 12, scale: 2 }).notNull(),
    paymentMethod: text("payment_method").default("efectivo").notNull(),
    description: text("description").notNull(),
    appointmentId: uuid("appointment_id").references(() => appointments.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("cash_movements_appointment_id_idx").on(t.appointmentId),
    index("cash_movements_created_at_idx").on(t.createdAt),
    check(
      "cash_movements_type_check",
      sql`${t.type} IN ('ingreso', 'egreso')`
    ),
    check("cash_movements_amount_ars_check", sql`${t.amountArs} > 0`),
    check(
      "cash_movements_payment_method_check",
      sql`${t.paymentMethod} IN ('efectivo', 'transferencia', 'mercado_pago', 'tarjeta')`
    ),
  ]
).enableRLS();
