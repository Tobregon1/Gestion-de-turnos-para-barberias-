import {
  pgTable,
  uuid,
  text,
  integer,
  numeric,
  boolean,
  timestamp,
} from "drizzle-orm/pg-core";

export const barbers = pgTable("barbers", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  specialty: text("specialty").default("Corte y Barba").notNull(),
  phone: text("phone"),
  commissionPct: integer("commission_pct").default(50).notNull(),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const services = pgTable("services", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  priceArs: numeric("price_ars", { precision: 12, scale: 2 }).notNull(),
  durationMinutes: integer("duration_minutes").default(30).notNull(),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const clients = pgTable("clients", {
  id: uuid("id").defaultRandom().primaryKey(),
  fullName: text("full_name").notNull(),
  phone: text("phone").notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const appointments = pgTable("appointments", {
  id: uuid("id").defaultRandom().primaryKey(),
  clientId: uuid("client_id").references(() => clients.id, { onDelete: "set null" }),
  barberId: uuid("barber_id").references(() => barbers.id, { onDelete: "set null" }),
  serviceId: uuid("service_id").references(() => services.id, { onDelete: "set null" }),
  appointmentDate: text("appointment_date").notNull(), // YYYY-MM-DD
  startTime: text("start_time").notNull(), // HH:mm
  status: text("status").default("pendiente").notNull(), // pendiente | confirmado | completado | cancelado
  priceArs: numeric("price_ars", { precision: 12, scale: 2 }).notNull(),
  paymentMethod: text("payment_method").default("efectivo").notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const cashMovements = pgTable("cash_movements", {
  id: uuid("id").defaultRandom().primaryKey(),
  type: text("type").notNull(), // ingreso | egreso
  amountArs: numeric("amount_ars", { precision: 12, scale: 2 }).notNull(),
  paymentMethod: text("payment_method").default("efectivo").notNull(),
  description: text("description").notNull(),
  appointmentId: uuid("appointment_id").references(() => appointments.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
