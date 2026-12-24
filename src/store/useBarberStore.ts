"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  AppointmentInput,
  AppointmentStatus,
  BarberInput,
  CashMovementInput,
  ClientInput,
  PaymentMethod,
  ServiceInput,
} from "@/lib/validations";
import { getTodayISO } from "@/lib/utils";

export interface Barber extends BarberInput {
  id: string;
  active: boolean;
}

export interface Service extends ServiceInput {
  id: string;
  active: boolean;
}

export interface Client extends ClientInput {
  id: string;
}

export interface Appointment extends AppointmentInput {
  id: string;
  status: AppointmentStatus;
}

export interface CashMovement extends CashMovementInput {
  id: string;
  appointmentId?: string;
  createdAt: string;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
}

interface BarberStore {
  barbers: Barber[];
  services: Service[];
  clients: Client[];
  appointments: Appointment[];
  cashMovements: CashMovement[];
  storageMode: "local" | "postgres";
  isLoading: boolean;
  isHydrated: boolean;
  syncError: string | null;
  setStorageMode: (mode: "local" | "postgres") => void;
  hydrateFromServer: () => Promise<void>;
  addBarber: (data: BarberInput) => Promise<ActionResult>;
  addService: (data: ServiceInput) => Promise<ActionResult>;
  addClient: (data: ClientInput) => Promise<ActionResult>;
  addAppointment: (data: AppointmentInput) => Promise<ActionResult>;
  updateAppointmentStatus: (
    id: string,
    status: AppointmentStatus
  ) => Promise<ActionResult>;
  addCashMovement: (data: CashMovementInput) => Promise<ActionResult>;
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
  {
    id: "44444444-4444-4444-8444-444444444402",
    clientId: "33333333-3333-4333-8333-333333333302",
    barberId: "11111111-1111-4111-8111-111111111102",
    serviceId: "22222222-2222-4222-8222-222222222201",
    appointmentDate: today,
    startTime: "11:30",
    priceArs: 10000,
    paymentMethod: "mercado_pago",
    status: "pendiente",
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
      clients: seedClients,
      appointments: seedAppointments,
      cashMovements: [],
      storageMode: "local",
      isLoading: false,
      isHydrated: false,
      syncError: null,

      setStorageMode: (mode) => set({ storageMode: mode }),

      hydrateFromServer: async () => {
        if (get().isLoading) return;
        set({ isLoading: true, syncError: null });
        try {
          const res = await fetch("/api/bootstrap", { cache: "no-store" });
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
              barbers: payload.data.barbers,
              services: payload.data.services,
              clients: payload.data.clients,
              appointments: payload.data.appointments,
              cashMovements: payload.data.cashMovements,
              storageMode: "postgres",
              isLoading: false,
              isHydrated: true,
              syncError: null,
            });
          } else {
            set({
              storageMode: "local",
              isLoading: false,
              isHydrated: true,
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
                error: await extractErrorMessage(
                  res,
                  "No se pudo guardar el barbero"
                ),
              };
            }
            const json = await res.json();
            if (json.data) {
              set((state) => ({ barbers: [...state.barbers, json.data] }));
            }
            return { ok: true };
          } catch {
            return { ok: false, error: "Error de red al guardar el barbero" };
          }
        }

        set((state) => ({
          barbers: [...state.barbers, { ...data, id: uid(), active: true }],
        }));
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
                error: await extractErrorMessage(
                  res,
                  "No se pudo guardar el servicio"
                ),
              };
            }
            const json = await res.json();
            if (json.data) {
              set((state) => ({ services: [...state.services, json.data] }));
            }
            return { ok: true };
          } catch {
            return { ok: false, error: "Error de red al guardar el servicio" };
          }
        }

        set((state) => ({
          services: [...state.services, { ...data, id: uid(), active: true }],
        }));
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
                error: await extractErrorMessage(
                  res,
                  "No se pudo guardar el cliente"
                ),
              };
            }
            const json = await res.json();
            if (json.data) {
              set((state) => ({ clients: [json.data, ...state.clients] }));
            }
            return { ok: true };
          } catch {
            return { ok: false, error: "Error de red al guardar el cliente" };
          }
        }

        set((state) => ({
          clients: [{ ...data, id: uid() }, ...state.clients],
        }));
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
                error: await extractErrorMessage(
                  res,
                  "No se pudo agendar el turno"
                ),
              };
            }
            const json = await res.json();
            if (json.data) {
              set((state) => ({
                appointments: [...state.appointments, json.data],
              }));
            }
            return { ok: true };
          } catch {
            return { ok: false, error: "Error de red al agendar el turno" };
          }
        }

        const newAppt: Appointment = { ...data, id: uid(), status: "pendiente" };
        set((state) => ({
          appointments: [...state.appointments, newAppt],
        }));
        return { ok: true };
      },

      updateAppointmentStatus: async (id, status) => {
        if (get().storageMode === "postgres") {
          try {
            const res = await fetch(`/api/appointments/${id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ status }),
            });
            if (!res.ok) {
              return {
                ok: false,
                error: await extractErrorMessage(
                  res,
                  "No se pudo actualizar el turno"
                ),
              };
            }
            const json = await res.json();
            const updatedAppt: Appointment | undefined = json.data?.appointment;
            const createdCash: CashMovement | null | undefined =
              json.data?.cashMovement;

            set((state) => ({
              appointments: updatedAppt
                ? state.appointments.map((a) =>
                    a.id === id ? updatedAppt : a
                  )
                : state.appointments,
              cashMovements: createdCash
                ? [createdCash, ...state.cashMovements]
                : state.cashMovements,
            }));
            return { ok: true };
          } catch {
            return {
              ok: false,
              error: "Error de red al actualizar el turno",
            };
          }
        }

        const state = get();
        const target = state.appointments.find((a) => a.id === id);
        if (!target) return { ok: false, error: "Turno no encontrado" };

        const updatedAppointments = state.appointments.map((a) =>
          a.id === id ? { ...a, status } : a
        );

        let updatedCash = state.cashMovements;
        if (
          status === "completado" &&
          target.status !== "completado" &&
          target.priceArs > 0
        ) {
          const client = state.clients.find((c) => c.id === target.clientId);
          const service = state.services.find((s) => s.id === target.serviceId);
          const movement: CashMovement = {
            id: uid(),
            type: "ingreso",
            amountArs: target.priceArs,
            paymentMethod: target.paymentMethod as PaymentMethod,
            description: `Turno: ${client?.fullName ?? "Cliente"} - ${service?.name ?? "Servicio"}`,
            appointmentId: target.id,
            createdAt: new Date().toISOString(),
          };
          updatedCash = [movement, ...state.cashMovements];
        }

        set({ appointments: updatedAppointments, cashMovements: updatedCash });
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
                  "No se pudo registrar el movimiento"
                ),
              };
            }
            const json = await res.json();
            if (json.data) {
              set((state) => ({
                cashMovements: [json.data, ...state.cashMovements],
              }));
            }
            return { ok: true };
          } catch {
            return {
              ok: false,
              error: "Error de red al registrar el movimiento",
            };
          }
        }

        set((state) => ({
          cashMovements: [
            { ...data, id: uid(), createdAt: new Date().toISOString() },
            ...state.cashMovements,
          ],
        }));
        return { ok: true };
      },
    }),
    {
      name: "barber-pro-storage-v2",
      partialize: (state) => ({
        barbers: state.barbers,
        services: state.services,
        clients: state.clients,
        appointments: state.appointments,
        cashMovements: state.cashMovements,
      }),
    }
  )
);
