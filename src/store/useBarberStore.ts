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

interface BarberStore {
  barbers: Barber[];
  services: Service[];
  clients: Client[];
  appointments: Appointment[];
  cashMovements: CashMovement[];
  storageMode: "local" | "postgres";
  setStorageMode: (mode: "local" | "postgres") => void;
  addBarber: (data: BarberInput) => void;
  addService: (data: ServiceInput) => void;
  addClient: (data: ClientInput) => void;
  addAppointment: (data: AppointmentInput) => void;
  updateAppointmentStatus: (id: string, status: AppointmentStatus) => void;
  addCashMovement: (data: CashMovementInput) => void;
}

const uid = () => crypto.randomUUID();
const today = getTodayISO();

const seedBarbers: Barber[] = [
  { id: "b-1", name: "Lucas Gómez", specialty: "Fade & Diseños", phone: "5493794000001", commissionPct: 50, active: true },
  { id: "b-2", name: "Matías Ruiz", specialty: "Corte Clásico & Navaja", phone: "5493794000002", commissionPct: 50, active: true },
];

const seedServices: Service[] = [
  { id: "s-1", name: "Corte Clásico / Fade", priceArs: 10000, durationMinutes: 30, active: true },
  { id: "s-2", name: "Corte + Barba Completo", priceArs: 14000, durationMinutes: 45, active: true },
  { id: "s-3", name: "Perfilado de Barba", priceArs: 6000, durationMinutes: 20, active: true },
];

const seedClients: Client[] = [
  { id: "c-1", fullName: "Juan Pérez", phone: "5493794111222", notes: "Fade medio en 0, tijera arriba" },
  { id: "c-2", fullName: "Carlos Ramírez", phone: "5493794333444", notes: "Barba con toalla caliente" },
];

const seedAppointments: Appointment[] = [
  {
    id: "a-1",
    clientId: "c-1",
    barberId: "b-1",
    serviceId: "s-2",
    appointmentDate: today,
    startTime: "10:00",
    priceArs: 14000,
    paymentMethod: "efectivo",
    status: "confirmado",
    notes: "",
  },
  {
    id: "a-2",
    clientId: "c-2",
    barberId: "b-2",
    serviceId: "s-1",
    appointmentDate: today,
    startTime: "11:30",
    priceArs: 10000,
    paymentMethod: "mercado_pago",
    status: "pendiente",
    notes: "",
  },
];

export const useBarberStore = create<BarberStore>()(
  persist(
    (set, get) => ({
      barbers: seedBarbers,
      services: seedServices,
      clients: seedClients,
      appointments: seedAppointments,
      cashMovements: [],
      storageMode: "local",

      setStorageMode: (mode) => set({ storageMode: mode }),

      addBarber: (data) =>
        set((state) => ({
          barbers: [...state.barbers, { ...data, id: uid(), active: true }],
        })),

      addService: (data) =>
        set((state) => ({
          services: [...state.services, { ...data, id: uid(), active: true }],
        })),

      addClient: (data) =>
        set((state) => ({
          clients: [{ ...data, id: uid() }, ...state.clients],
        })),

      addAppointment: (data) => {
        const newAppt: Appointment = { ...data, id: uid(), status: "pendiente" };
        set((state) => ({
          appointments: [...state.appointments, newAppt],
        }));

        // Si hay DATABASE_URL configurada en el servidor, también intenta persistir vía API
        fetch("/api/appointments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }).catch(() => {});
      },

      updateAppointmentStatus: (id, status) => {
        const state = get();
        const target = state.appointments.find((a) => a.id === id);
        if (!target) return;

        const updatedAppointments = state.appointments.map((a) =>
          a.id === id ? { ...a, status } : a
        );

        let updatedCash = state.cashMovements;
        if (status === "completado" && target.status !== "completado") {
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
      },

      addCashMovement: (data) =>
        set((state) => ({
          cashMovements: [
            { ...data, id: uid(), createdAt: new Date().toISOString() },
            ...state.cashMovements,
          ],
        })),
    }),
    {
      name: "barber-pro-storage-v1",
    }
  )
);
