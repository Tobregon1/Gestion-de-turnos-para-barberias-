"use client";

import Link from "next/link";
import { CalendarDays, Wallet, Users, Scissors, ArrowRight } from "lucide-react";
import { useBarberStore } from "@/store/useBarberStore";
import { formatARS, getTodayISO } from "@/lib/utils";
import RevenueChart from "@/components/RevenueChart";

export default function DashboardPage() {
  const { appointments, clients, barbers, services, cashMovements } = useBarberStore();
  const today = getTodayISO();

  const todayAppts = appointments
    .filter((a) => a.appointmentDate === today)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const todayIncome = cashMovements
    .filter((m) => m.type === "ingreso")
    .reduce((acc, m) => acc + m.amountArs, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-sand">Panel General</h1>
          <p className="text-sm text-stone-400 mt-1">Resumen operativo ({today})</p>
        </div>
        <Link
          href="/agenda"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-brass hover:bg-brass-light text-obsidian font-semibold text-sm transition-colors"
        >
          Ir a la Agenda <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-charcoal border border-espresso rounded-xl p-5">
          <div className="flex items-center justify-between text-stone-400 text-sm">
            <span>Turnos Hoy</span>
            <CalendarDays className="w-4 h-4 text-brass" />
          </div>
          <p className="text-2xl font-bold text-sand mt-2">{todayAppts.length}</p>
        </div>

        <div className="bg-charcoal border border-espresso rounded-xl p-5">
          <div className="flex items-center justify-between text-stone-400 text-sm">
            <span>Ingresos Registrados</span>
            <Wallet className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-bold text-sand mt-2">{formatARS(todayIncome)}</p>
        </div>

        <div className="bg-charcoal border border-espresso rounded-xl p-5">
          <div className="flex items-center justify-between text-stone-400 text-sm">
            <span>Clientes</span>
            <Users className="w-4 h-4 text-sky-400" />
          </div>
          <p className="text-2xl font-bold text-sand mt-2">{clients.length}</p>
        </div>

        <div className="bg-charcoal border border-espresso rounded-xl p-5">
          <div className="flex items-center justify-between text-stone-400 text-sm">
            <span>Barberos Activos</span>
            <Scissors className="w-4 h-4 text-brass" />
          </div>
          <p className="text-2xl font-bold text-sand mt-2">{barbers.length}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <RevenueChart />

        <div className="bg-charcoal border border-espresso rounded-xl p-5">
          <h2 className="text-lg font-semibold text-sand mb-4">Próximos Turnos de Hoy</h2>
          {todayAppts.length === 0 ? (
            <p className="text-sm text-stone-400">No hay turnos cargados para hoy.</p>
          ) : (
            <div className="divide-y divide-espresso">
              {todayAppts.map((appt) => {
                const client = clients.find((c) => c.id === appt.clientId);
                const barber = barbers.find((b) => b.id === appt.barberId);
                const service = services.find((s) => s.id === appt.serviceId);
                return (
                  <div key={appt.id} className="py-3 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-sm font-semibold text-brass mr-2">
                        {appt.startTime}
                      </span>
                      <span className="text-sand font-medium">
                        {client?.fullName ?? "Cliente"}
                      </span>
                      <p className="text-xs text-stone-400">
                        {service?.name ?? "Servicio"} • {barber?.name ?? "Barbero"}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-sand">{formatARS(appt.priceArs)}</p>
                      <span className="text-xs capitalize text-stone-400">{appt.status}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
