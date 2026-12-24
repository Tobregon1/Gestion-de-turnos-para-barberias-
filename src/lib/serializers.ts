import type { InferSelectModel } from "drizzle-orm";
import type {
  appointments,
  barbers,
  cashMovements,
  clients,
  services,
} from "@/db/schema";
import type { AppointmentStatus, PaymentMethod } from "@/lib/validations";

type BarberRow = InferSelectModel<typeof barbers>;
type ServiceRow = InferSelectModel<typeof services>;
type ClientRow = InferSelectModel<typeof clients>;
type AppointmentRow = InferSelectModel<typeof appointments>;
type CashMovementRow = InferSelectModel<typeof cashMovements>;

export function serializeBarber(row: BarberRow) {
  return {
    id: row.id,
    name: row.name,
    specialty: row.specialty,
    phone: row.phone ?? "",
    commissionPct: row.commissionPct,
    active: row.active,
  };
}

export function serializeService(row: ServiceRow) {
  return {
    id: row.id,
    name: row.name,
    priceArs: Number(row.priceArs),
    durationMinutes: row.durationMinutes,
    active: row.active,
  };
}

export function serializeClient(row: ClientRow) {
  return {
    id: row.id,
    fullName: row.fullName,
    phone: row.phone,
    notes: row.notes ?? "",
  };
}

export function serializeAppointment(row: AppointmentRow) {
  return {
    id: row.id,
    clientId: row.clientId ?? "",
    barberId: row.barberId ?? "",
    serviceId: row.serviceId ?? "",
    appointmentDate: row.appointmentDate,
    startTime: row.startTime,
    status: row.status as AppointmentStatus,
    priceArs: Number(row.priceArs),
    paymentMethod: row.paymentMethod as PaymentMethod,
    notes: row.notes ?? "",
  };
}

export function serializeCashMovement(row: CashMovementRow) {
  return {
    id: row.id,
    type: row.type as "ingreso" | "egreso",
    amountArs: Number(row.amountArs),
    paymentMethod: row.paymentMethod as PaymentMethod,
    description: row.description,
    appointmentId: row.appointmentId ?? undefined,
    createdAt:
      row.createdAt instanceof Date
        ? row.createdAt.toISOString()
        : String(row.createdAt),
  };
}
