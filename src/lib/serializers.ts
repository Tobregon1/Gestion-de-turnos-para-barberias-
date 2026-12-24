import type { InferSelectModel } from "drizzle-orm";
import type {
  appointments,
  barberBlocks,
  barbers,
  cashMovements,
  clients,
  products,
  services,
  shopSettings,
  staffProfiles,
  WeeklyScheduleDay,
} from "@/db/schema";
import { DEFAULT_WEEKLY_SCHEDULE } from "@/db/schema";
import type {
  AppointmentStatus,
  CashCategory,
  DepositStatus,
  PaymentMethod,
  StaffRole,
} from "@/lib/validations";

type BarberRow = InferSelectModel<typeof barbers>;
type ServiceRow = InferSelectModel<typeof services>;
type ProductRow = InferSelectModel<typeof products>;
type ClientRow = InferSelectModel<typeof clients>;
type AppointmentRow = InferSelectModel<typeof appointments>;
type CashMovementRow = InferSelectModel<typeof cashMovements>;
type ShopSettingsRow = InferSelectModel<typeof shopSettings>;
type BarberBlockRow = InferSelectModel<typeof barberBlocks>;
type StaffProfileRow = InferSelectModel<typeof staffProfiles>;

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

export function serializeProduct(row: ProductRow) {
  return {
    id: row.id,
    name: row.name,
    priceArs: Number(row.priceArs),
    stock: row.stock,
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
    manageToken: row.manageToken ?? undefined,
    depositAmountArs: Number(row.depositAmountArs ?? 0),
    depositStatus: (row.depositStatus ?? "no_requerido") as DepositStatus,
    extrasArs: Number(row.extrasArs ?? 0),
    extrasSummary: row.extrasSummary ?? "",
  };
}

export function serializeCashMovement(row: CashMovementRow) {
  return {
    id: row.id,
    type: row.type as "ingreso" | "egreso",
    category: (row.category ?? "general") as CashCategory,
    amountArs: Number(row.amountArs),
    paymentMethod: row.paymentMethod as PaymentMethod,
    description: row.description,
    appointmentId: row.appointmentId ?? undefined,
    barberId: row.barberId ?? undefined,
    createdAt:
      row.createdAt instanceof Date
        ? row.createdAt.toISOString()
        : String(row.createdAt),
  };
}

export function serializeShopSettings(row?: ShopSettingsRow | null) {
  return {
    shopName: row?.shopName ?? "Barber Club",
    shopPhone: row?.shopPhone ?? "",
    shopAddress: row?.shopAddress ?? "",
    slotIntervalMinutes: row?.slotIntervalMinutes ?? 30,
    minLeadMinutesToday: row?.minLeadMinutesToday ?? 15,
    maxAdvanceDays: row?.maxAdvanceDays ?? 30,
    cancellationHoursBefore: row?.cancellationHoursBefore ?? 2,
    depositEnabled: row?.depositEnabled ?? false,
    depositType: (row?.depositType ?? "percentage") as "percentage" | "fixed",
    depositValue: Number(row?.depositValue ?? 30),
    weeklySchedule: (Array.isArray(row?.weeklySchedule) &&
    row.weeklySchedule.length === 7
      ? row.weeklySchedule
      : DEFAULT_WEEKLY_SCHEDULE) as WeeklyScheduleDay[],
  };
}

export function serializeBarberBlock(row: BarberBlockRow) {
  return {
    id: row.id,
    barberId: row.barberId ?? null,
    blockDate: row.blockDate,
    startTime: row.startTime ?? null,
    endTime: row.endTime ?? null,
    reason: row.reason,
  };
}

export function serializeStaffProfile(row: StaffProfileRow) {
  return {
    id: row.id,
    username: row.username,
    fullName: row.fullName,
    role: row.role as StaffRole,
    barberId: row.barberId ?? null,
    active: row.active,
  };
}
