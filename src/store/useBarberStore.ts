"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  AppointmentInput,
  AppointmentStatus,
  BarberBlockInput,
  BarberInput,
  CashCategory,
  CashMovementInput,
  ClientInput,
  DepositStatus,
  PaymentMethod,
  ProductInput,
  ServiceInput,
  ShopSettingsInput,
  StaffRole,
} from "@/lib/validations";
import {
  DEFAULT_SHOP_SETTINGS,
  type ShopScheduleSettings,
} from "@/lib/booking";
import { getTodayISO } from "@/lib/utils";

export interface Barber extends BarberInput {
  id: string;
  active: boolean;
}

export interface Service extends ServiceInput {
  id: string;
  active: boolean;
}

export interface Product extends ProductInput {
  id: string;
  active: boolean;
}

export interface Client extends ClientInput {
  id: string;
}

export interface Appointment extends AppointmentInput {
  id: string;
  status: AppointmentStatus;
  manageToken?: string;
  depositAmountArs?: number;
  depositStatus?: DepositStatus;
  extrasArs?: number;
  extrasSummary?: string;
}

export interface CashMovement extends CashMovementInput {
  id: string;
  category: CashCategory;
  appointmentId?: string;
  barberId?: string | null;
  createdAt: string;
}

export interface BarberBlock {
  id: string;
  barberId: string | null;
  blockDate: string;
  startTime: string | null;
  endTime: string | null;
  reason: string;
}

export interface StaffMember {
  id: string;
  username: string;
  fullName: string;
  role: StaffRole;
  barberId: string | null;
  active: boolean;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
}

interface AppointmentPatchPayload {
  status?: AppointmentStatus;
  barberId?: string;
  serviceId?: string;
  appointmentDate?: string;
  startTime?: string;
  priceArs?: number;
  paymentMethod?: PaymentMethod;
  notes?: string;
  extras?: { productId: string; quantity: number }[];
}

interface BarberStore {
  barbers: Barber[];
  services: Service[];
  products: Product[];
  clients: Client[];
  appointments: Appointment[];
  cashMovements: CashMovement[];
  settings: ShopScheduleSettings;
  blocks: BarberBlock[];
  staffList: StaffMember[];
  currentStaff: StaffMember | null;
  mercadoPagoReady: boolean;
  storageMode: "local" | "postgres";
  isLoading: boolean;
  isHydrated: boolean;
  lastHydratedAt: number | null;
  syncError: string | null;
  setStorageMode: (mode: "local" | "postgres") => void;
  hydrateFromServer: (options?: { force?: boolean }) => Promise<void>;
  addBarber: (data: BarberInput) => Promise<ActionResult>;
  updateBarber: (
    id: string,
    patch: Partial<BarberInput>
  ) => Promise<ActionResult>;
  deleteBarber: (id: string) => Promise<ActionResult>;
  addService: (data: ServiceInput) => Promise<ActionResult>;
  updateService: (
    id: string,
    patch: Partial<ServiceInput>
  ) => Promise<ActionResult>;
  deleteService: (id: string) => Promise<ActionResult>;
  addProduct: (data: ProductInput) => Promise<ActionResult>;
  updateProduct: (
    id: string,
    patch: Partial<ProductInput>
  ) => Promise<ActionResult>;
  deleteProduct: (id: string) => Promise<ActionResult>;
  addClient: (data: ClientInput) => Promise<ActionResult>;
  updateClient: (
    id: string,
    patch: Partial<ClientInput>
  ) => Promise<ActionResult>;
  deleteClient: (id: string) => Promise<ActionResult>;
  addAppointment: (data: AppointmentInput) => Promise<ActionResult>;
  updateAppointment: (
    id: string,
    patch: AppointmentPatchPayload
  ) => Promise<ActionResult>;
  updateAppointmentStatus: (
    id: string,
    status: AppointmentStatus
  ) => Promise<ActionResult>;
  deleteAppointment: (id: string) => Promise<ActionResult>;
  addCashMovement: (data: CashMovementInput) => Promise<ActionResult>;
  recordCommissionPayout: (data: {
    barberId: string;
    amountArs: number;
    paymentMethod: PaymentMethod;
    periodLabel: string;
  }) => Promise<ActionResult>;
  updateSettings: (data: ShopSettingsInput) => Promise<ActionResult>;
  addBlock: (data: BarberBlockInput) => Promise<ActionResult>;
  deleteBlock: (id: string) => Promise<ActionResult>;
  addStaffMember: (data: {
    username: string;
    password: string;
    fullName: string;
    role: StaffRole;
    barberId?: string | null;
  }) => Promise<ActionResult>;
  updateStaffMember: (
    id: string,
    patch: {
      role?: StaffRole;
      barberId?: string | null;
      active?: boolean;
      fullName?: string;
      password?: string;
    }
  ) => Promise<ActionResult>;
  deleteStaffMember: (id: string) => Promise<ActionResult>;
}

const uid = () => crypto.randomUUID();
const today = getTodayISO();

const seedBarbers: Barber[] = [
  {
    id: "11111111-1111-4111-8111-111111111101",
    name: "Lucas Gómez",
    specialty: "Fade & Diseños",
    phone: "5493794000001",
    commissionPct: 50,
    active: true,
  },
  {
    id: "11111111-1111-4111-8111-111111111102",
    name: "Matías Ruiz",
    specialty: "Corte Clásico & Navaja",
    phone: "5493794000002",
    commissionPct: 50,
    active: true,
  },
];

const seedServices: Service[] = [
  {
    id: "22222222-2222-4222-8222-222222222201",
    name: "Corte Clásico / Fade",
    priceArs: 10000,
    durationMinutes: 30,
    active: true,
  },
  {
    id: "22222222-2222-4222-8222-222222222202",
    name: "Corte + Barba Completo",
    priceArs: 14000,
    durationMinutes: 45,
    active: true,
  },
  {
    id: "22222222-2222-4222-8222-222222222203",
    name: "Perfilado de Barba",
    priceArs: 6000,
    durationMinutes: 20,
    active: true,
  },
];

const seedProducts: Product[] = [
  {
    id: "55555555-5555-4555-8555-555555555501",
    name: "Pomada Mate 100g",
    priceArs: 8500,
    stock: 12,
    active: true,
  },
  {
    id: "55555555-5555-4555-8555-555555555502",
    name: "Aceite para Barba 30ml",
    priceArs: 9500,
    stock: 8,
    active: true,
  },
];

const seedClients: Client[] = [
  {
    id: "33333333-3333-4333-8333-333333333301",
    fullName: "Juan Pérez",
    phone: "5493794111222",
    notes: "Fade medio en 0, tijera arriba",
  },
  {
    id: "33333333-3333-4333-8333-333333333302",
    fullName: "Carlos Ramírez",
    phone: "5493794333444",
    notes: "Barba con toalla caliente",
  },
];

const seedAppointments: Appointment[] = [
  {
    id: "44444444-4444-4444-8444-444444444401",
    clientId: "33333333-3333-4333-8333-333333333301",
    barberId: "11111111-1111-4111-8111-111111111101",
    serviceId: "22222222-2222-4222-8222-222222222202",
    appointmentDate: today,
    startTime: "10:00",
    priceArs: 14000,
    paymentMethod: "efectivo",
    status: "confirmado",
    notes: "",
  },
];

async function extractErrorMessage(res: Response, fallback: string) {
  try {
    const json = await res.json();
    return typeof json?.error === "string" ? json.error : fallback;
  } catch {
    return fallback;
  }
}

export const useBarberStore = create<BarberStore>()(
  persist(
    (set, get) => ({
      barbers: seedBarbers,
      services: seedServices,
      products: seedProducts,
      clients: seedClients,
      appointments: seedAppointments,
      cashMovements: [],
      settings: DEFAULT_SHOP_SETTINGS,
      blocks: [],
      staffList: [],
      currentStaff: null,
      mercadoPagoReady: false,
      storageMode: "local",
      isLoading: false,
      isHydrated: false,
      lastHydratedAt: null,
      syncError: null,

      setStorageMode: (mode) => set({ storageMode: mode }),

      hydrateFromServer: async (options) => {
        const state = get();
        if (state.isLoading) return;
        const STALE_MS = 30_000;
        if (
          !options?.force &&
          state.isHydrated &&
          state.lastHydratedAt &&
          Date.now() - state.lastHydratedAt < STALE_MS
        ) {
          return;
        }
        set({ isLoading: true, syncError: null });
        try {
          const res = await fetch("/api/bootstrap", { cache: "no-store" });
          if (res.status === 401 || res.status === 403) {
            set({ isLoading: false, isHydrated: true });
            if (typeof window !== "undefined") {
              window.location.href = "/login";
            }
            return;
          }
          if (!res.ok) {
            const errorMsg = await extractErrorMessage(
              res,
              "Error al conectar con Supabase"
            );
            set({ isLoading: false, isHydrated: true, syncError: errorMsg });
            return;
          }

          const payload = await res.json();
          if (payload.mode === "postgres" && payload.data) {
            set({
              barbers: payload.data.barbers ?? [],
              services: payload.data.services ?? [],
              products: payload.data.products ?? [],
              clients: payload.data.clients ?? [],
              appointments: payload.data.appointments ?? [],
              cashMovements: payload.data.cashMovements ?? [],
              settings: payload.data.settings ?? DEFAULT_SHOP_SETTINGS,
              blocks: payload.data.blocks ?? [],
              staffList: payload.data.staffList ?? [],
              currentStaff: payload.data.currentStaff ?? null,
              mercadoPagoReady: Boolean(payload.data.mercadoPagoReady),
              storageMode: "postgres",
              isLoading: false,
              isHydrated: true,
              lastHydratedAt: Date.now(),
              syncError: null,
            });
          } else {
            set({
              storageMode: "local",
              isLoading: false,
              isHydrated: true,
              lastHydratedAt: Date.now(),
              syncError: null,
            });
          }
        } catch {
          set({
            isLoading: false,
            isHydrated: true,
            syncError: "Sin respuesta del servidor",
          });
        }
      },

      addBarber: async (data) => {
        if (get().storageMode === "postgres") {
          try {
            const res = await fetch("/api/barbers", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(data),
            });
            if (!res.ok) {
              return {
                ok: false,
                error: await extractErrorMessage(res, "Error al guardar barbero"),
              };
            }
            const json = await res.json();
            if (json.data) {
              set((s) => ({ barbers: [...s.barbers, json.data] }));
            }
            return { ok: true };
          } catch {
            return { ok: false, error: "Error de red al guardar barbero" };
          }
        }
        set((s) => ({
          barbers: [...s.barbers, { ...data, id: uid(), active: true }],
        }));
        return { ok: true };
      },

      updateBarber: async (id, patch) => {
        if (get().storageMode === "postgres") {
          try {
            const res = await fetch(`/api/barbers/${id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(patch),
            });
            if (!res.ok) {
              return {
                ok: false,
                error: await extractErrorMessage(res, "Error al editar barbero"),
              };
            }
            const json = await res.json();
            if (json.data) {
              set((s) => ({
                barbers: s.barbers.map((b) => (b.id === id ? json.data : b)),
              }));
            }
            return { ok: true };
          } catch {
            return { ok: false, error: "Error de red al editar barbero" };
          }
        }
        set((s) => ({
          barbers: s.barbers.map((b) => (b.id === id ? { ...b, ...patch } : b)),
        }));
        return { ok: true };
      },

      deleteBarber: async (id) => {
        if (get().storageMode === "postgres") {
          try {
            const res = await fetch(`/api/barbers/${id}`, { method: "DELETE" });
            if (!res.ok) {
              return {
                ok: false,
                error: await extractErrorMessage(res, "Error al eliminar barbero"),
              };
            }
            set((s) => ({ barbers: s.barbers.filter((b) => b.id !== id) }));
            return { ok: true };
          } catch {
            return { ok: false, error: "Error de red al eliminar barbero" };
          }
        }
        set((s) => ({ barbers: s.barbers.filter((b) => b.id !== id) }));
        return { ok: true };
      },

      addService: async (data) => {
        if (get().storageMode === "postgres") {
          try {
            const res = await fetch("/api/services", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(data),
            });
            if (!res.ok) {
              return {
                ok: false,
                error: await extractErrorMessage(res, "Error al guardar servicio"),
              };
            }
            const json = await res.json();
            if (json.data) {
              set((s) => ({ services: [...s.services, json.data] }));
            }
            return { ok: true };
          } catch {
            return { ok: false, error: "Error de red al guardar servicio" };
          }
        }
        set((s) => ({
          services: [...s.services, { ...data, id: uid(), active: true }],
        }));
        return { ok: true };
      },

      updateService: async (id, patch) => {
        if (get().storageMode === "postgres") {
          try {
            const res = await fetch(`/api/services/${id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(patch),
            });
            if (!res.ok) {
              return {
                ok: false,
                error: await extractErrorMessage(res, "Error al editar servicio"),
              };
            }
            const json = await res.json();
            if (json.data) {
              set((s) => ({
                services: s.services.map((svc) =>
                  svc.id === id ? json.data : svc
                ),
              }));
            }
            return { ok: true };
          } catch {
            return { ok: false, error: "Error de red al editar servicio" };
          }
        }
        set((s) => ({
          services: s.services.map((svc) =>
            svc.id === id ? { ...svc, ...patch } : svc
          ),
        }));
        return { ok: true };
      },

      deleteService: async (id) => {
        if (get().storageMode === "postgres") {
          try {
            const res = await fetch(`/api/services/${id}`, { method: "DELETE" });
            if (!res.ok) {
              return {
                ok: false,
                error: await extractErrorMessage(res, "Error al eliminar servicio"),
              };
            }
            set((s) => ({ services: s.services.filter((svc) => svc.id !== id) }));
            return { ok: true };
          } catch {
            return { ok: false, error: "Error de red al eliminar servicio" };
          }
        }
        set((s) => ({ services: s.services.filter((svc) => svc.id !== id) }));
        return { ok: true };
      },

      addProduct: async (data) => {
        if (get().storageMode === "postgres") {
          try {
            const res = await fetch("/api/products", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(data),
            });
            if (!res.ok) {
              return {
                ok: false,
                error: await extractErrorMessage(res, "Error al crear producto"),
              };
            }
            const json = await res.json();
            if (json.data) {
              set((s) => ({ products: [...s.products, json.data] }));
            }
            return { ok: true };
          } catch {
            return { ok: false, error: "Error de red al crear producto" };
          }
        }
        set((s) => ({
          products: [...s.products, { ...data, id: uid(), active: true }],
        }));
        return { ok: true };
      },

      updateProduct: async (id, patch) => {
        if (get().storageMode === "postgres") {
          try {
            const res = await fetch(`/api/products/${id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(patch),
            });
            if (!res.ok) {
              return {
                ok: false,
                error: await extractErrorMessage(res, "Error al editar producto"),
              };
            }
            const json = await res.json();
            if (json.data) {
              set((s) => ({
                products: s.products.map((p) => (p.id === id ? json.data : p)),
              }));
            }
            return { ok: true };
          } catch {
            return { ok: false, error: "Error de red al editar producto" };
          }
        }
        set((s) => ({
          products: s.products.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        }));
        return { ok: true };
      },

      deleteProduct: async (id) => {
        if (get().storageMode === "postgres") {
          try {
            const res = await fetch(`/api/products/${id}`, { method: "DELETE" });
            if (!res.ok) {
              return {
                ok: false,
                error: await extractErrorMessage(res, "Error al eliminar producto"),
              };
            }
            set((s) => ({ products: s.products.filter((p) => p.id !== id) }));
            return { ok: true };
          } catch {
            return { ok: false, error: "Error de red al eliminar producto" };
          }
        }
        set((s) => ({ products: s.products.filter((p) => p.id !== id) }));
        return { ok: true };
      },

      addClient: async (data) => {
        if (get().storageMode === "postgres") {
          try {
            const res = await fetch("/api/clients", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(data),
            });
            if (!res.ok) {
              return {
                ok: false,
                error: await extractErrorMessage(res, "Error al guardar cliente"),
              };
            }
            const json = await res.json();
            if (json.data) {
              set((s) => ({ clients: [json.data, ...s.clients] }));
            }
            return { ok: true };
          } catch {
            return { ok: false, error: "Error de red al guardar cliente" };
          }
        }
        set((s) => ({ clients: [{ ...data, id: uid() }, ...s.clients] }));
        return { ok: true };
      },

      updateClient: async (id, patch) => {
        if (get().storageMode === "postgres") {
          try {
            const res = await fetch(`/api/clients/${id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(patch),
            });
            if (!res.ok) {
              return {
                ok: false,
                error: await extractErrorMessage(res, "Error al editar cliente"),
              };
            }
            const json = await res.json();
            if (json.data) {
              set((s) => ({
                clients: s.clients.map((c) => (c.id === id ? json.data : c)),
              }));
            }
            return { ok: true };
          } catch {
            return { ok: false, error: "Error de red al editar cliente" };
          }
        }
        set((s) => ({
          clients: s.clients.map((c) => (c.id === id ? { ...c, ...patch } : c)),
        }));
        return { ok: true };
      },

      deleteClient: async (id) => {
        if (get().storageMode === "postgres") {
          try {
            const res = await fetch(`/api/clients/${id}`, { method: "DELETE" });
            if (!res.ok) {
              return {
                ok: false,
                error: await extractErrorMessage(res, "Error al eliminar cliente"),
              };
            }
            set((s) => ({ clients: s.clients.filter((c) => c.id !== id) }));
            return { ok: true };
          } catch {
            return { ok: false, error: "Error de red al eliminar cliente" };
          }
        }
        set((s) => ({ clients: s.clients.filter((c) => c.id !== id) }));
        return { ok: true };
      },

      addAppointment: async (data) => {
        if (get().storageMode === "postgres") {
          try {
            const res = await fetch("/api/appointments", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(data),
            });
            if (!res.ok) {
              return {
                ok: false,
                error: await extractErrorMessage(res, "Error al agendar turno"),
              };
            }
            const json = await res.json();
            if (json.data) {
              set((s) => ({ appointments: [...s.appointments, json.data] }));
            }
            return { ok: true };
          } catch {
            return { ok: false, error: "Error de red al agendar turno" };
          }
        }
        const newAppt: Appointment = { ...data, id: uid(), status: "pendiente" };
        set((s) => ({ appointments: [...s.appointments, newAppt] }));
        return { ok: true };
      },

      updateAppointment: async (id, patch) => {
        if (get().storageMode === "postgres") {
          try {
            const res = await fetch(`/api/appointments/${id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(patch),
            });
            if (!res.ok) {
              return {
                ok: false,
                error: await extractErrorMessage(res, "Error al actualizar turno"),
              };
            }
            const json = await res.json();
            const updatedAppt: Appointment | undefined = json.data?.appointment;
            const createdMovements: CashMovement[] =
              json.data?.cashMovements ??
              (json.data?.cashMovement ? [json.data.cashMovement] : []);
            const updatedProducts: Product[] = json.data?.updatedProducts ?? [];

            set((s) => ({
              appointments: updatedAppt
                ? s.appointments.map((a) => (a.id === id ? updatedAppt : a))
                : s.appointments,
              cashMovements:
                createdMovements.length > 0
                  ? [...createdMovements, ...s.cashMovements]
                  : s.cashMovements,
              products:
                updatedProducts.length > 0
                  ? s.products.map(
                      (p) => updatedProducts.find((up) => up.id === p.id) ?? p
                    )
                  : s.products,
            }));
            return { ok: true };
          } catch {
            return { ok: false, error: "Error de red al actualizar turno" };
          }
        }

        const state = get();
        const target = state.appointments.find((a) => a.id === id);
        if (!target) return { ok: false, error: "Turno no encontrado" };

        const merged: Appointment = { ...target, ...patch };
        let updatedCash = state.cashMovements;
        if (
          patch.status === "completado" &&
          target.status !== "completado" &&
          merged.priceArs > 0
        ) {
          const client = state.clients.find((c) => c.id === merged.clientId);
          const service = state.services.find((s) => s.id === merged.serviceId);
          updatedCash = [
            {
              id: uid(),
              type: "ingreso",
              category: "turno",
              amountArs: merged.priceArs,
              paymentMethod: merged.paymentMethod as PaymentMethod,
              description: `Turno: ${client?.fullName ?? "Cliente"} - ${service?.name ?? "Servicio"}`,
              appointmentId: merged.id,
              barberId: merged.barberId,
              createdAt: new Date().toISOString(),
            },
            ...state.cashMovements,
          ];
        }

        set({
          appointments: state.appointments.map((a) => (a.id === id ? merged : a)),
          cashMovements: updatedCash,
        });
        return { ok: true };
      },

      updateAppointmentStatus: async (id, status) => {
        return get().updateAppointment(id, { status });
      },

      deleteAppointment: async (id) => {
        if (get().storageMode === "postgres") {
          try {
            const res = await fetch(`/api/appointments/${id}`, {
              method: "DELETE",
            });
            if (!res.ok) {
              return {
                ok: false,
                error: await extractErrorMessage(res, "Error al eliminar turno"),
              };
            }
            set((s) => ({
              appointments: s.appointments.filter((a) => a.id !== id),
            }));
            return { ok: true };
          } catch {
            return { ok: false, error: "Error de red al eliminar turno" };
          }
        }
        set((s) => ({
          appointments: s.appointments.filter((a) => a.id !== id),
        }));
        return { ok: true };
      },

      addCashMovement: async (data) => {
        if (get().storageMode === "postgres") {
          try {
            const res = await fetch("/api/cash-movements", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(data),
            });
            if (!res.ok) {
              return {
                ok: false,
                error: await extractErrorMessage(
                  res,
                  "Error al registrar movimiento"
                ),
              };
            }
            const json = await res.json();
            if (json.data) {
              set((s) => ({ cashMovements: [json.data, ...s.cashMovements] }));
            }
            return { ok: true };
          } catch {
            return { ok: false, error: "Error de red al registrar movimiento" };
          }
        }
        set((s) => ({
          cashMovements: [
            {
              ...data,
              category: data.category ?? "general",
              id: uid(),
              createdAt: new Date().toISOString(),
            },
            ...s.cashMovements,
          ],
        }));
        return { ok: true };
      },

      recordCommissionPayout: async (data) => {
        if (get().storageMode === "postgres") {
          try {
            const res = await fetch("/api/commissions/payout", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(data),
            });
            if (!res.ok) {
              return {
                ok: false,
                error: await extractErrorMessage(
                  res,
                  "Error al registrar pago de comisión"
                ),
              };
            }
            const json = await res.json();
            if (json.data) {
              set((s) => ({ cashMovements: [json.data, ...s.cashMovements] }));
            }
            return { ok: true };
          } catch {
            return { ok: false, error: "Error de red al liquidar comisión" };
          }
        }

        const barber = get().barbers.find((b) => b.id === data.barberId);
        return get().addCashMovement({
          type: "egreso",
          category: "comision",
          amountArs: data.amountArs,
          paymentMethod: data.paymentMethod,
          description: `Liquidación comisión: ${barber?.name ?? "Barbero"} (${data.periodLabel})`,
          barberId: data.barberId,
        });
      },

      updateSettings: async (data) => {
        if (get().storageMode === "postgres") {
          try {
            const res = await fetch("/api/settings", {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(data),
            });
            if (!res.ok) {
              return {
                ok: false,
                error: await extractErrorMessage(
                  res,
                  "Error al guardar configuración"
                ),
              };
            }
            const json = await res.json();
            if (json.data) set({ settings: json.data });
            return { ok: true };
          } catch {
            return { ok: false, error: "Error de red al guardar configuración" };
          }
        }
        set({ settings: data });
        return { ok: true };
      },

      addBlock: async (data) => {
        if (get().storageMode === "postgres") {
          try {
            const res = await fetch("/api/blocks", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(data),
            });
            if (!res.ok) {
              return {
                ok: false,
                error: await extractErrorMessage(res, "Error al crear bloqueo"),
              };
            }
            const json = await res.json();
            if (json.data) {
              set((s) => ({ blocks: [...s.blocks, json.data] }));
            }
            return { ok: true };
          } catch {
            return { ok: false, error: "Error de red al crear bloqueo" };
          }
        }
        set((s) => ({
          blocks: [
            ...s.blocks,
            {
              id: uid(),
              barberId: data.barberId ?? null,
              blockDate: data.blockDate,
              startTime: data.startTime ?? null,
              endTime: data.endTime ?? null,
              reason: data.reason,
            },
          ],
        }));
        return { ok: true };
      },

      deleteBlock: async (id) => {
        if (get().storageMode === "postgres") {
          try {
            const res = await fetch(`/api/blocks/${id}`, { method: "DELETE" });
            if (!res.ok) {
              return {
                ok: false,
                error: await extractErrorMessage(res, "Error al quitar bloqueo"),
              };
            }
            set((s) => ({ blocks: s.blocks.filter((b) => b.id !== id) }));
            return { ok: true };
          } catch {
            return { ok: false, error: "Error de red al quitar bloqueo" };
          }
        }
        set((s) => ({ blocks: s.blocks.filter((b) => b.id !== id) }));
        return { ok: true };
      },

      addStaffMember: async (data) => {
        try {
          const res = await fetch("/api/staff", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
          });
          if (!res.ok) {
            return {
              ok: false,
              error: await extractErrorMessage(res, "Error al agregar usuario"),
            };
          }
          const json = await res.json();
          if (json.data) {
            set((s) => ({ staffList: [...s.staffList, json.data] }));
          }
          return { ok: true };
        } catch {
          return { ok: false, error: "Error de red al agregar usuario" };
        }
      },

      updateStaffMember: async (id, patch) => {
        try {
          const res = await fetch(`/api/staff/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(patch),
          });
          if (!res.ok) {
            return {
              ok: false,
              error: await extractErrorMessage(res, "Error al actualizar usuario"),
            };
          }
          const json = await res.json();
          if (json.data) {
            set((s) => ({
              staffList: s.staffList.map((st) => (st.id === id ? json.data : st)),
            }));
          }
          return { ok: true };
        } catch {
          return { ok: false, error: "Error de red al actualizar usuario" };
        }
      },

      deleteStaffMember: async (id) => {
        try {
          const res = await fetch(`/api/staff/${id}`, { method: "DELETE" });
          if (!res.ok) {
            return {
              ok: false,
              error: await extractErrorMessage(res, "Error al quitar usuario"),
            };
          }
          set((s) => ({ staffList: s.staffList.filter((st) => st.id !== id) }));
          return { ok: true };
        } catch {
          return { ok: false, error: "Error de red al quitar usuario" };
        }
      },
    }),
    {
      name: "barber-pro-storage-v3",
      partialize: (state) => ({
        barbers: state.barbers,
        services: state.services,
        products: state.products,
        clients: state.clients,
        appointments: state.appointments,
        cashMovements: state.cashMovements,
        settings: state.settings,
        blocks: state.blocks,
      }),
    }
  )
);
