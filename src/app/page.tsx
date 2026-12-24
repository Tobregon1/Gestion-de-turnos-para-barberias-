"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  CalendarDays,
  Wallet,
  Users,
  Scissors,
  ArrowRight,
  MessageCircle,
  BellRing,
} from "lucide-react";
import { useBarberStore } from "@/store/useBarberStore";
import { buildWhatsAppLink, formatARS, getTodayISO } from "@/lib/utils";
import RevenueChart from "@/components/RevenueChart";

function daysBetweenISO(olderISO: string, newerISO: string): number {
  const [y1, m1, d1] = olderISO.split("-").map(Number);
  const [y2, m2, d2] = newerISO.split("-").map(Number);
  const utc1 = Date.UTC(y1, m1 - 1, d1);
  const utc2 = Date.UTC(y2, m2 - 1, d2);
  return Math.floor((utc2 - utc1) / 86_400_000);
}

export default function DashboardPage() {
  const { appointments, clients, barbers, services, cashMovements, settings } =
    useBarberStore();
  const today = getTodayISO();

  const todayAppts = useMemo(
    () =>
      appointments
        .filter((a) => a.appointmentDate === today && a.status !== "cancelado")
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [appointments, today]
  );

  const todayIncome = useMemo(
    () =>
      cashMovements
        .filter((m) => m.type === "ingreso")
        .reduce((acc, m) => acc + m.amountArs, 0),
    [cashMovements]
  );

  const activeBarbersCount = useMemo(
    () => barbers.filter((b) => b.active).length,
    [barbers]
  );

  // Clientes que hace >= 25 días no vienen (y no tienen turno futuro agendado)
  const overdueClients = useMemo(() => {
    const result: {
      client: (typeof clients)[number];
      lastDate: string;
      daysAgo: number;
      barberName: string;
    }[] = [];

    for (const client of clients) {
      const clientAppts = appointments.filter(
        (a) => a.clientId === client.id && a.status !== "cancelado"
      );
      if (clientAppts.length === 0) continue;

      const hasUpcoming = clientAppts.some(
        (a) => a.appointmentDate >= today && a.status !== "completado"
      );
      if (hasUpcoming) continue;

      const pastAppts = clientAppts
        .filter((a) => a.appointmentDate <= today)
        .sort((a, b) => b.appointmentDate.localeCompare(a.appointmentDate));

      if (pastAppts.length === 0) continue;
      const latest = pastAppts[0];
      const daysAgo = daysBetweenISO(latest.appointmentDate, today);

      if (daysAgo >= 25) {
        const barber = barbers.find((b) => b.id === latest.barberId);
        result.push({
          client,
          lastDate: latest.appointmentDate,
          daysAgo,
          barberName: barber?.name ?? "tu barbero",
        });
      }
    }

    return result.sort((a, b) => b.daysAgo - a.daysAgo).slice(0, 6);
  }, [clients, appointments, barbers, today]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-sand">Panel General</h1>
          <p className="text-sm text-stone-400 mt-1">
            Resumen operativo ({today})
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/comisiones"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-charcoal border border-espresso hover:border-brass/50 text-sand font-medium text-sm transition-colors"
          >
            Comisiones
          </Link>
          <Link
            href="/agenda"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-brass hover:bg-brass-light text-obsidian font-semibold text-sm transition-colors"
          >
            Ir a la Agenda <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-charcoal border border-espresso rounded-xl p-5">
          <div className="flex items-center justify-between text-stone-400 text-sm">
            <span>Turnos Activos Hoy</span>
            <CalendarDays className="w-4 h-4 text-brass" />
          </div>
          <p className="text-2xl font-bold text-sand mt-2">{todayAppts.length}</p>
        </div>

        <div className="bg-charcoal border border-espresso rounded-xl p-5">
          <div className="flex items-center justify-between text-stone-400 text-sm">
            <span>Ingresos Totales</span>
            <Wallet className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-bold text-sand mt-2">
            {formatARS(todayIncome)}
          </p>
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
          <p className="text-2xl font-bold text-sand mt-2">
            {activeBarbersCount}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <RevenueChart />

        <div className="bg-charcoal border border-espresso rounded-xl p-5">
          <h2 className="text-lg font-semibold text-sand mb-4">
            Próximos Turnos de Hoy
          </h2>
          {todayAppts.length === 0 ? (
            <p className="text-sm text-stone-400">
              No hay turnos activos cargados para hoy.
            </p>
          ) : (
            <div className="divide-y divide-espresso">
              {todayAppts.map((appt) => {
                const client = clients.find((c) => c.id === appt.clientId);
                const barber = barbers.find((b) => b.id === appt.barberId);
                const service = services.find((s) => s.id === appt.serviceId);
                return (
                  <div
                    key={appt.id}
                    className="py-3 flex items-center justify-between gap-2"
                  >
                    <div>
                      <span className="font-mono text-sm font-semibold text-brass mr-2">
                        {appt.startTime}
                      </span>
                      <span className="text-sand font-medium">
                        {client?.fullName ?? "Cliente"}
                      </span>
                      <p className="text-xs text-stone-400">
                        {service?.name ?? "Servicio"} •{" "}
                        {barber?.name ?? "Barbero"}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-sand">
                        {formatARS(appt.priceArs + (appt.extrasArs ?? 0))}
                      </p>
                      <span className="text-xs capitalize text-stone-400">
                        {appt.status}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Alertas de retorno de clientes */}
      <div className="bg-charcoal border border-espresso rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-brass/15 text-brass-light flex items-center justify-center">
              <BellRing className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-sand">
                Alertas de Retorno (+25 días sin venir)
              </h2>
              <p className="text-xs text-stone-400">
                Recordales por WhatsApp que toca retoque y compartiles el link de
                reservas.
              </p>
            </div>
          </div>
          <Link
            href="/clientes"
            className="text-xs text-brass-light hover:underline"
          >
            Ver todos los clientes
          </Link>
        </div>

        {overdueClients.length === 0 ? (
          <p className="text-sm text-stone-400">
            ¡Excelente! Por ahora no hay clientes atrasados más de 25 días desde
            su última visita.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {overdueClients.map(({ client, lastDate, daysAgo, barberName }) => {
              const waUrl = buildWhatsAppLink(
                client.phone,
                `Hola ${client.fullName.split(" ")[0]}! Hace ${daysAgo} días que no pasás por ${settings.shopName}. ¿Querés que te guardemos un lugar esta semana con ${barberName}?`
              );
              return (
                <div
                  key={client.id}
                  className="rounded-xl bg-obsidian/80 border border-espresso p-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-sand text-sm truncate">
                      {client.fullName}
                    </p>
                    <p className="text-xs text-amber-400 mt-0.5">
                      Hace {daysAgo} días ({lastDate})
                    </p>
                    <p className="text-[11px] text-stone-400 truncate">
                      Último barbero: {barberName}
                    </p>
                  </div>
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="p-2.5 rounded-lg bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30 shrink-0"
                    title="Enviar recordatorio de retoque por WhatsApp"
                  >
                    <MessageCircle className="w-4 h-4" />
                  </a>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
