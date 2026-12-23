"use client";

import { useState } from "react";
import { Plus, MessageCircle, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { useBarberStore } from "@/store/useBarberStore";
import { appointmentSchema, PaymentMethod } from "@/lib/validations";
import { buildWhatsAppLink, formatARS, getTodayISO } from "@/lib/utils";

export default function AgendaPage() {
  const {
    appointments,
    clients,
    barbers,
    services,
    addAppointment,
    updateAppointmentStatus,
  } = useBarberStore();

  const [selectedDate, setSelectedDate] = useState(getTodayISO());
  const [clientId, setClientId] = useState(clients[0]?.id ?? "");
  const [barberId, setBarberId] = useState(barbers[0]?.id ?? "");
  const [serviceId, setServiceId] = useState(services[0]?.id ?? "");
  const [startTime, setStartTime] = useState("10:00");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("efectivo");

  const filtered = appointments
    .filter((a) => a.appointmentDate === selectedDate)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const svc = services.find((s) => s.id === serviceId);
    const parsed = appointmentSchema.safeParse({
      clientId,
      barberId,
      serviceId,
      appointmentDate: selectedDate,
      startTime,
      priceArs: svc?.priceArs ?? 0,
      paymentMethod,
      notes: "",
    });

    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Revisá los datos del turno");
      return;
    }

    addAppointment(parsed.data);
    toast.success("Turno agendado correctamente");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-sand">Agenda de Turnos</h1>
          <p className="text-sm text-stone-400">Creá turnos, recordá por WhatsApp y cobrá en un clic</p>
        </div>
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="bg-charcoal border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
        />
      </div>

      {/* Formulario rápido validado con Zod */}
      <form
        onSubmit={handleCreate}
        className="bg-charcoal border border-espresso rounded-xl p-4 grid grid-cols-1 md:grid-cols-6 gap-3"
      >
        <select
          value={clientId}
          onChange={(e) => setClientId(e.target.value)}
          className="bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
        >
          {clients.map((c) => (
            <option key={c.id} value={c.id}>{c.fullName}</option>
          ))}
        </select>

        <select
          value={barberId}
          onChange={(e) => setBarberId(e.target.value)}
          className="bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
        >
          {barbers.map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>

        <select
          value={serviceId}
          onChange={(e) => setServiceId(e.target.value)}
          className="bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
        >
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({formatARS(s.priceArs)})
            </option>
          ))}
        </select>

        <input
          type="time"
          value={startTime}
          onChange={(e) => setStartTime(e.target.value)}
          className="bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
        />

        <select
          value={paymentMethod}
          onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
          className="bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
        >
          <option value="efectivo">Efectivo</option>
          <option value="transferencia">Transferencia</option>
          <option value="mercado_pago">Mercado Pago</option>
          <option value="tarjeta">Tarjeta</option>
        </select>

        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-brass hover:bg-brass-light text-obsidian font-semibold text-sm py-2"
        >
          <Plus className="w-4 h-4" /> Agendar
        </button>
      </form>

      {/* Tabla de turnos */}
      <div className="bg-charcoal border border-espresso rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <p className="p-6 text-sm text-stone-400">No hay turnos para el {selectedDate}.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-obsidian/60 text-stone-400 border-b border-espresso">
                <tr>
                  <th className="px-4 py-3">Hora</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Servicio</th>
                  <th className="px-4 py-3">Barbero</th>
                  <th className="px-4 py-3">Precio</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-espresso">
                {filtered.map((appt) => {
                  const client = clients.find((c) => c.id === appt.clientId);
                  const barber = barbers.find((b) => b.id === appt.barberId);
                  const service = services.find((s) => s.id === appt.serviceId);
                  const waLink = client?.phone
                    ? buildWhatsAppLink(
                        client.phone,
                        `Hola ${client.fullName}, te recordamos tu turno hoy a las ${appt.startTime} hs con ${barber?.name ?? "tu barbero"}.`
                      )
                    : null;

                  return (
                    <tr key={appt.id} className="hover:bg-espresso/40">
                      <td className="px-4 py-3 font-mono font-semibold text-brass">{appt.startTime}</td>
                      <td className="px-4 py-3 font-medium text-sand">{client?.fullName ?? "-"}</td>
                      <td className="px-4 py-3 text-stone-300">{service?.name ?? "-"}</td>
                      <td className="px-4 py-3 text-stone-300">{barber?.name ?? "-"}</td>
                      <td className="px-4 py-3 font-medium text-sand">{formatARS(appt.priceArs)}</td>
                      <td className="px-4 py-3 capitalize text-xs">
                        <span className="px-2.5 py-1 rounded-full bg-espresso text-sand">
                          {appt.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          {waLink && (
                            <a
                              href={waLink}
                              target="_blank"
                              rel="noreferrer"
                              className="p-1.5 rounded-lg bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30"
                              title="Recordar por WhatsApp"
                            >
                              <MessageCircle className="w-4 h-4" />
                            </a>
                          )}
                          {appt.status !== "completado" && (
                            <button
                              onClick={() => {
                                updateAppointmentStatus(appt.id, "completado");
                                toast.success("Turno completado e ingreso registrado en caja");
                              }}
                              className="p-1.5 rounded-lg bg-espresso text-emerald-400 hover:bg-stone-800"
                              title="Completar y cobrar"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                          )}
                          {appt.status !== "cancelado" && (
                            <button
                              onClick={() => {
                                updateAppointmentStatus(appt.id, "cancelado");
                                toast.info("Turno cancelado");
                              }}
                              className="p-1.5 rounded-lg bg-espresso text-red-400 hover:bg-stone-800"
                              title="Cancelar"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
