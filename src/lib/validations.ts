import { z } from "zod";

export const appointmentStatusEnum = z.enum([
  "pendiente",
  "confirmado",
  "completado",
  "cancelado",
]);

export const paymentMethodEnum = z.enum([
  "efectivo",
  "transferencia",
  "mercado_pago",
  "tarjeta",
]);

export const cashCategoryEnum = z.enum([
  "turno",
  "sena",
  "producto",
  "comision",
  "general",
]);

export const depositStatusEnum = z.enum([
  "no_requerido",
  "pendiente",
  "pagado",
  "reembolsado",
]);

export const staffRoleEnum = z.enum(["admin", "barber"]);

export const barberSchema = z.object({
  name: z.string().trim().min(2, "Ingresá el nombre del barbero"),
  specialty: z.string().trim().min(2, "Ingresá una especialidad").default("Corte y Barba"),
  phone: z.string().trim().optional().default(""),
  commissionPct: z.coerce.number().min(0).max(100).default(50),
  active: z.boolean().optional().default(true),
});

export const barberPatchSchema = barberSchema.partial();

export const serviceSchema = z.object({
  name: z.string().trim().min(2, "Ingresá el nombre del servicio"),
  priceArs: z.coerce.number().min(0, "El precio debe ser mayor o igual a 0"),
  durationMinutes: z.coerce.number().min(5, "Mínimo 5 minutos").default(30),
  active: z.boolean().optional().default(true),
});

export const servicePatchSchema = serviceSchema.partial();

export const productSchema = z.object({
  name: z.string().trim().min(2, "Ingresá el nombre del producto"),
  priceArs: z.coerce.number().min(0, "El precio debe ser mayor o igual a 0"),
  stock: z.coerce.number().int().min(0, "El stock no puede ser negativo").default(0),
  active: z.boolean().optional().default(true),
});

export const productPatchSchema = productSchema.partial();

export const clientSchema = z.object({
  fullName: z.string().trim().min(2, "Ingresá el nombre completo"),
  phone: z.string().trim().min(6, "Ingresá un número de WhatsApp válido"),
  notes: z.string().trim().optional().default(""),
});

export const clientPatchSchema = clientSchema.partial();

export const appointmentSchema = z.object({
  clientId: z.string().uuid("Seleccioná un cliente"),
  barberId: z.string().uuid("Seleccioná un barbero"),
  serviceId: z.string().uuid("Seleccioná un servicio"),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida"),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, "Hora inválida"),
  priceArs: z.coerce.number().min(0),
  paymentMethod: paymentMethodEnum.default("efectivo"),
  notes: z.string().trim().optional().default(""),
});

export const appointmentExtraItemSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.coerce.number().int().min(1).max(50),
});

export const appointmentPatchSchema = z.object({
  status: appointmentStatusEnum.optional(),
  barberId: z.string().uuid().optional(),
  serviceId: z.string().uuid().optional(),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  priceArs: z.coerce.number().min(0).optional(),
  paymentMethod: paymentMethodEnum.optional(),
  notes: z.string().trim().max(500).optional(),
  extras: z.array(appointmentExtraItemSchema).optional(),
});

export const cashMovementSchema = z.object({
  type: z.enum(["ingreso", "egreso"]),
  category: cashCategoryEnum.optional().default("general"),
  amountArs: z.coerce.number().positive("El monto debe ser mayor a 0"),
  paymentMethod: paymentMethodEnum.default("efectivo"),
  description: z.string().trim().min(2, "Ingresá una descripción"),
  barberId: z.string().uuid().optional().nullable(),
});

export const publicBookingSchema = z.object({
  serviceId: z.string().uuid("Seleccioná un servicio válido"),
  barberId: z.union([
    z.literal("any"),
    z.string().uuid("Seleccioná un barbero válido"),
  ]),
  appointmentDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Seleccioná una fecha válida"),
  startTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/, "Seleccioná un horario válido"),
  clientName: z.string().trim().min(2, "Ingresá tu nombre y apellido").max(120),
  clientPhone: z
    .string()
    .trim()
    .refine(
      (val) => val.replace(/\D/g, "").length >= 8,
      "Ingresá un número de WhatsApp válido (mínimo 8 dígitos)"
    ),
  paymentMethod: paymentMethodEnum.default("efectivo"),
  notes: z.string().trim().max(300, "Máximo 300 caracteres").optional().default(""),
});

export const publicBookingActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("cancel"),
  }),
  z.object({
    action: z.literal("reschedule"),
    appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida"),
    startTime: z.string().regex(/^\d{2}:\d{2}$/, "Horario inválido"),
    barberId: z.union([z.literal("any"), z.string().uuid()]).optional(),
  }),
]);

export const scheduleBlockSchema = z
  .object({
    start: z.string().regex(/^\d{2}:\d{2}$/),
    end: z.string().regex(/^\d{2}:\d{2}$/),
  })
  .refine((b) => b.end > b.start, "La hora de cierre debe ser posterior a la de apertura");

export const weeklyScheduleDaySchema = z.object({
  day: z.number().int().min(0).max(6),
  open: z.boolean(),
  blocks: z.array(scheduleBlockSchema).max(3),
});

export const shopSettingsSchema = z.object({
  shopName: z.string().trim().min(2, "Ingresá el nombre de la barbería").max(80),
  shopPhone: z.string().trim().max(40).default(""),
  shopAddress: z.string().trim().max(160).default(""),
  slotIntervalMinutes: z.coerce
    .number()
    .int()
    .refine((v) => [15, 20, 30, 45, 60].includes(v), "Intervalo inválido"),
  minLeadMinutesToday: z.coerce.number().int().min(0).max(240),
  maxAdvanceDays: z.coerce.number().int().min(1).max(90),
  cancellationHoursBefore: z.coerce.number().int().min(0).max(72),
  depositEnabled: z.boolean(),
  depositType: z.enum(["percentage", "fixed"]),
  depositValue: z.coerce.number().min(0),
  weeklySchedule: z.array(weeklyScheduleDaySchema).length(7),
});

export const barberBlockSchema = z.object({
  barberId: z.string().uuid().nullable().optional(),
  blockDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida"),
  startTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/, "Hora inicio inválida")
    .nullable()
    .optional(),
  endTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/, "Hora fin inválida")
    .nullable()
    .optional(),
  reason: z.string().trim().min(2, "Ingresá un motivo").max(120).default("Bloqueado"),
});

export const commissionPayoutSchema = z.object({
  barberId: z.string().uuid("Barbero inválido"),
  amountArs: z.coerce.number().positive("El monto debe ser mayor a 0"),
  paymentMethod: paymentMethodEnum.default("efectivo"),
  periodLabel: z.string().trim().min(2).max(120),
});

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "El usuario debe tener al menos 3 caracteres")
  .max(32, "El usuario puede tener hasta 32 caracteres")
  .regex(
    /^[a-z0-9._-]+$/,
    "Solo letras minúsculas, números, puntos, guiones y guión bajo (sin espacios)"
  );

export const passwordSchema = z
  .string()
  .min(4, "La contraseña debe tener al menos 4 caracteres")
  .max(100, "Contraseña demasiado larga");

export const loginCredentialsSchema = z.object({
  username: usernameSchema,
  password: z.string().min(1, "Ingresá tu contraseña"),
});

export const setupAdminSchema = z.object({
  fullName: z.string().trim().min(2, "Ingresá tu nombre completo").max(120),
  username: usernameSchema,
  password: passwordSchema,
});

export const createStaffSchema = z.object({
  username: usernameSchema,
  password: passwordSchema,
  fullName: z.string().trim().min(2, "Ingresá el nombre").max(120),
  role: staffRoleEnum.default("barber"),
  barberId: z.string().uuid().nullable().optional(),
});

export const staffPatchSchema = z.object({
  role: staffRoleEnum.optional(),
  barberId: z.string().uuid().nullable().optional(),
  active: z.boolean().optional(),
  fullName: z.string().trim().min(2).max(120).optional(),
  password: passwordSchema.optional(),
});

export type BarberInput = z.infer<typeof barberSchema>;
export type ServiceInput = z.infer<typeof serviceSchema>;
export type ProductInput = z.infer<typeof productSchema>;
export type ClientInput = z.infer<typeof clientSchema>;
export type AppointmentInput = z.infer<typeof appointmentSchema>;
export type CashMovementInput = z.infer<typeof cashMovementSchema>;
export type PublicBookingInput = z.infer<typeof publicBookingSchema>;
export type ShopSettingsInput = z.infer<typeof shopSettingsSchema>;
export type BarberBlockInput = z.infer<typeof barberBlockSchema>;
export type AppointmentStatus = z.infer<typeof appointmentStatusEnum>;
export type PaymentMethod = z.infer<typeof paymentMethodEnum>;
export type CashCategory = z.infer<typeof cashCategoryEnum>;
export type DepositStatus = z.infer<typeof depositStatusEnum>;
export type StaffRole = z.infer<typeof staffRoleEnum>;
