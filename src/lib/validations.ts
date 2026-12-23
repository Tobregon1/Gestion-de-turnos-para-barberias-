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

export const barberSchema = z.object({
  name: z.string().min(2, "Ingresá el nombre del barbero"),
  specialty: z.string().min(2, "Ingresá una especialidad").default("Corte y Barba"),
  phone: z.string().optional().default(""),
  commissionPct: z.coerce.number().min(0).max(100).default(50),
});

export const serviceSchema = z.object({
  name: z.string().min(2, "Ingresá el nombre del servicio"),
  priceArs: z.coerce.number().min(0, "El precio debe ser mayor o igual a 0"),
  durationMinutes: z.coerce.number().min(5, "Mínimo 5 minutos").default(30),
});

export const clientSchema = z.object({
  fullName: z.string().min(2, "Ingresá el nombre completo"),
  phone: z.string().min(6, "Ingresá un número de WhatsApp válido"),
  notes: z.string().optional().default(""),
});

export const appointmentSchema = z.object({
  clientId: z.string().min(1, "Seleccioná un cliente"),
  barberId: z.string().min(1, "Seleccioná un barbero"),
  serviceId: z.string().min(1, "Seleccioná un servicio"),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida"),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, "Hora inválida"),
  priceArs: z.coerce.number().min(0),
  paymentMethod: paymentMethodEnum.default("efectivo"),
  notes: z.string().optional().default(""),
});

export const cashMovementSchema = z.object({
  type: z.enum(["ingreso", "egreso"]),
  amountArs: z.coerce.number().positive("El monto debe ser mayor a 0"),
  paymentMethod: paymentMethodEnum.default("efectivo"),
  description: z.string().min(2, "Ingresá una descripción"),
});

export type BarberInput = z.infer<typeof barberSchema>;
export type ServiceInput = z.infer<typeof serviceSchema>;
export type ClientInput = z.infer<typeof clientSchema>;
export type AppointmentInput = z.infer<typeof appointmentSchema>;
export type CashMovementInput = z.infer<typeof cashMovementSchema>;
export type AppointmentStatus = z.infer<typeof appointmentStatusEnum>;
export type PaymentMethod = z.infer<typeof paymentMethodEnum>;
