"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Plus,
  MessageCircle,
  CheckCircle2,
  XCircle,
  RefreshCw,
  ExternalLink,
  CalendarClock,
  Check,
  ShoppingBag,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Appointment, useBarberStore } from "@/store/useBarberStore";
import { appointmentSchema, PaymentMethod } from "@/lib/validations";
import { buildWhatsAppLink, formatARS, getTodayISO } from "@/lib/utils";

export default function AgendaPage() {
  const {
    appointments,
    clients,
    barbers,
    services,
    products,
    currentStaff,
    isLoading,
    hydrateFromServer,
    addAppointment,
    updateAppointment,
  } = useBarberStore();

  useEffect(() => {
    void hydrateFromServer();
  }, [hydrateFromServer]);

  const [selectedDate, setSelectedDate] = useState(getTodayISO());
  const [filterBarberId, setFilterBarberId] = useState<string>("all");
  const [clientId, setClientId] = useState("");
  const [barberId, setBarberId] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [startTime, setStartTime] = useState("10:00");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("efectivo");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modal de Cobro / Completar con extras de productos
  const [checkoutAppt, setCheckoutAppt] = useState<Appointment | null>(null);
  const [checkoutPayment, setCheckoutPayment] =
    useState<PaymentMethod>("efectivo");
  const [extraQuantities, setExtraQuantities] = useState<
    Record<string, number>
  >({});
  const [checkoutBusy, setCheckoutBusy] = useState(false);

  // Modal de Reprogramación
  const [rescheduleAppt, setRescheduleAppt] = useState<Appointment | null>(
    null
  );
  const [editDate, setEditDate] = useState("");
  const [editTime, setEditTime] = useState("");
  const [editBarberId, setEditBarberId] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [rescheduleBusy, setRescheduleBusy] = useState(false);

  const activeBarbers = useMemo(
    () => barbers.filter((b) => b.active),
    [barbers]
  );
  const activeServices = useMemo(
    () => services.filter((s) => s.active),
    [services]
  );
  const activeProducts = useMemo(
    () => products.filter((p) => p.active),
    [products]
  );
  const clientsById = useMemo(
    () => new Map(clients.map((c) => [c.id, c])),
    [clients]
  );
  const barbersById = useMemo(
    () => new Map(barbers.map((b) => [b.id, b])),
    [barbers]
  );
  const servicesById = useMemo(
    () => new Map(services.map((s) => [s.id, s])),
    [services]
  );

  const linkedBarberId =
    currentStaff?.role === "barber" ? currentStaff.barberId : null;

  const effectiveClientId = clients.some((c) => c.id === clientId)
    ? clientId
    : (clients[0]?.id ?? "");
  const effectiveBarberId = linkedBarberId
    ? linkedBarberId
    : activeBarbers.some((b) => b.id === barberId)
      ? barberId
      : (activeBarbers[0]?.id ?? barbers[0]?.id ?? "");
  const effectiveServiceId = activeServices.some((s) => s.id === serviceId)
    ? serviceId
    : (activeServices[0]?.id ?? services[0]?.id ?? "");

  const filtered = useMemo(
    () =>
      appointments
        .filter((a) => a.appointmentDate === selectedDate)
        .filter(
          (a) => filterBarberId === "all" || a.barberId === filterBarberId
        )
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [appointments, selectedDate, filterBarberId]
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const svc = services.find((s) => s.id === effectiveServiceId);
    const parsed = appointmentSchema.safeParse({
      clientId: effectiveClientId,
      barberId: effectiveBarberId,
      serviceId: effectiveServiceId,
      appointmentDate: selectedDate,
      startTime,
      priceArs: svc?.priceArs ?? 0,
      paymentMethod,
      notes: "",
    });

    if (!parsed.success) {
      toast.error(
        parsed.error.issues[0]?.message ?? "Revisá los datos del turno"
      );
      return;
    }

    setIsSubmitting(true);
    const result = await addAppointment(parsed.data);
    setIsSubmitting(false);

    if (!result.ok) {
      toast.error(result.error ?? "No se pudo agendar el turno");
      return;
    }

    toast.success("Turno agendado correctamente");
  };

  const openCheckoutModal = (appt: Appointment) => {
    setCheckoutAppt(appt);
    setCheckoutPayment(appt.paymentMethod);
    setExtraQuantities({});
  };

  const handleFinalizeCheckout = async () => {
    if (!checkoutAppt) return;
    setCheckoutBusy(true);
    const extras = Object.entries(extraQuantities)
      .filter(([, qty]) => qty > 0)
      .map(([productId, quantity]) => ({ productId, quantity }));

    const result = await updateAppointment(checkoutAppt.id, {
      status: "completado",
      paymentMethod: checkoutPayment,
      extras,
    });
    setCheckoutBusy(false);

    if (!result.ok) {
      toast.error(result.error ?? "No se pudo completar el cobro");
      return;
    }
    setCheckoutAppt(null);
    toast.success("Turno completado e ingresos registrados en Caja");
  };

  const openRescheduleModal = (appt: Appointment) => {
    setRescheduleAppt(appt);
    setEditDate(appt.appointmentDate);
    setEditTime(appt.startTime);
    setEditBarberId(appt.barberId);
    setEditNotes(appt.notes ?? "");
  };

  const handleSaveReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleAppt) return;
    setRescheduleBusy(true);
    const result = await updateAppointment(rescheduleAppt.id, {
      appointmentDate: editDate,
      startTime: editTime,
      barberId: editBarberId,
      notes: editNotes,
    });
    setRescheduleBusy(false);
    if (!result.ok) {
      toast.error(result.error ?? "No se pudo reprogramar el turno");
      return;
    }
    setRescheduleAppt(null);
    toast.success("Turno reprogramado correctamente");
  };

  const handleQuickStatus = async (
    id: string,
    status: "confirmado" | "cancelado"
  ) => {
    const result = await updateAppointment(id, { status });
    if (!result.ok) {
      toast.error(result.error ?? "No se pudo actualizar el turno");
      return;
    }
    toast.success(
      status === "confirmado" ? "Turno confirmado" : "Turno cancelado"
    );
  };

  const checkoutExtrasTotal = useMemo(() => {
    return Object.entries(extraQuantities).reduce((sum, [pid, qty]) => {
      const p = products.find((item) => item.id === pid);
      return sum + (p ? p.priceArs * qty : 0);
    }, 0);
  }, [extraQuantities, products]);

  const checkoutPaidDeposit =
    checkoutAppt?.depositStatus === "pagado"
      ? (checkoutAppt.depositAmountArs ?? 0)
      : 0;
  const checkoutRemainingService = checkoutAppt
    ? Math.max(0, checkoutAppt.priceArs - checkoutPaidDeposit)
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-sand">Agenda de Turnos</h1>
          <p className="text-sm text-stone-400">
            Creá, reprogramá, cobrá con productos extras y recordá por WhatsApp
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Link
            href="/reservar"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-charcoal border border-espresso hover:border-brass/50 text-xs font-medium text-brass-light transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Vista cliente
          </Link>
          <button
            type="button"
            onClick={() => void hydrateFromServer({ force: true })}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-charcoal border border-espresso hover:border-brass/50 text-xs font-medium text-stone-300 hover:text-sand transition-colors disabled:opacity-60"
            title="Actualizar turnos desde Supabase"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isLoading ? "animate-spin text-brass" : ""}`}
            />
            Actualizar
          </button>
          {!linkedBarberId && (
            <select
              value={filterBarberId}
              onChange={(e) => setFilterBarberId(e.target.value)}
              className="bg-charcoal border border-espresso rounded-lg px-3 py-2 text-xs text-sand"
            >
              <option value="all">Todos los barberos</option>
              {barbers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          )}
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="bg-charcoal border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
          />
        </div>
      </div>

      {/* Formulario rápido validado con Zod */}
      <form
        onSubmit={handleCreate}
        className="bg-charcoal border border-espresso rounded-xl p-4 grid grid-cols-1 md:grid-cols-6 gap-3"
      >
        <select
          value={effectiveClientId}
          onChange={(e) => setClientId(e.target.value)}
          className="bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
        >
          {clients.length === 0 ? (
            <option value="">Sin clientes cargados</option>
          ) : (
            clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.fullName}
              </option>
            ))
          )}
        </select>

        <select
          value={effectiveBarberId}
          onChange={(e) => setBarberId(e.target.value)}
          disabled={Boolean(linkedBarberId)}
          className="bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand disabled:opacity-70"
        >
          {activeBarbers.length === 0 ? (
            <option value="">Sin barberos activos</option>
          ) : (
            activeBarbers.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))
          )}
        </select>

        <select
          value={effectiveServiceId}
          onChange={(e) => setServiceId(e.target.value)}
          className="bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
        >
          {activeServices.length === 0 ? (
            <option value="">Sin servicios activos</option>
          ) : (
            activeServices.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({formatARS(s.priceArs)})
              </option>
            ))
          )}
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
          disabled={isSubmitting}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-brass hover:bg-brass-light disabled:opacity-60 text-obsidian font-semibold text-sm py-2"
        >
          <Plus className="w-4 h-4" />{" "}
          {isSubmitting ? "Guardando..." : "Agendar"}
        </button>
      </form>

      {/* Tabla de turnos */}
      <div className="bg-charcoal border border-espresso rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <p className="p-6 text-sm text-stone-400">
            No hay turnos para el {selectedDate}.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-obsidian/60 text-stone-400 border-b border-espresso">
                <tr>
                  <th className="px-4 py-3">Hora</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Servicio</th>
                  <th className="px-4 py-3">Barbero</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-espresso">
                {filtered.map((appt) => {
                  const client = clientsById.get(appt.clientId);
                  const barber = barbersById.get(appt.barberId);
                  const service = servicesById.get(appt.serviceId);
                  const manageLink =
                    appt.manageToken && typeof window !== "undefined"
                      ? ` Gestioná tu turno acá: ${window.location.origin}/reservar/turno/${appt.manageToken}`
                      : "";
                  const waLink = client?.phone
                    ? buildWhatsAppLink(
                        client.phone,
                        `Hola ${client.fullName}, te recordamos tu turno el ${appt.appointmentDate} a las ${appt.startTime} hs con ${barber?.name ?? "tu barbero"}.${manageLink}`
                      )
                    : null;

                  return (
                    <tr key={appt.id} className="hover:bg-espresso/40">
                      <td className="px-4 py-3 font-mono font-semibold text-brass">
                        {appt.startTime}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-sand">
                          {client?.fullName ?? "-"}
                        </p>
                        {appt.notes && (
                          <p className="text-[11px] text-stone-400 truncate max-w-[200px]">
                            {appt.notes}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-stone-300">
                        <p>{service?.name ?? "-"}</p>
                        {appt.extrasSummary && (
                          <p className="text-[11px] text-brass-light">
                            + {appt.extrasSummary}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-stone-300">
                        {barber?.name ?? "-"}
                      </td>
                      <td className="px-4 py-3 font-medium text-sand">
                        <p>{formatARS(appt.priceArs + (appt.extrasArs ?? 0))}</p>
                        {appt.depositStatus === "pagado" && (
                          <span className="text-[10px] text-emerald-400">
                            Seña paga ({formatARS(appt.depositAmountArs ?? 0)})
                          </span>
                        )}
                        {appt.depositStatus === "pendiente" &&
                          (appt.depositAmountArs ?? 0) > 0 && (
                            <span className="text-[10px] text-sky-400">
                              Seña pend. ({formatARS(appt.depositAmountArs ?? 0)})
                            </span>
                          )}
                      </td>
                      <td className="px-4 py-3 capitalize text-xs">
                        <span
                          className={`px-2.5 py-1 rounded-full ${
                            appt.status === "completado"
                              ? "bg-emerald-500/15 text-emerald-400"
                              : appt.status === "confirmado"
                                ? "bg-sky-500/15 text-sky-300"
                                : appt.status === "cancelado"
                                  ? "bg-red-500/15 text-red-400"
                                  : "bg-espresso text-sand"
                          }`}
                        >
                          {appt.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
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
                          {appt.status === "pendiente" && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleQuickStatus(appt.id, "confirmado")
                              }
                              className="p-1.5 rounded-lg bg-espresso text-sky-400 hover:bg-stone-800"
                              title="Confirmar asistencia"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                          )}
                          {appt.status !== "completado" &&
                            appt.status !== "cancelado" && (
                              <button
                                type="button"
                                onClick={() => openRescheduleModal(appt)}
                                className="p-1.5 rounded-lg bg-espresso text-brass-light hover:bg-stone-800"
                                title="Reprogramar turno"
                              >
                                <CalendarClock className="w-4 h-4" />
                              </button>
                            )}
                          {appt.status !== "completado" && (
                            <button
                              type="button"
                              onClick={() => openCheckoutModal(appt)}
                              className="p-1.5 rounded-lg bg-espresso text-emerald-400 hover:bg-stone-800"
                              title="Completar y cobrar (con extras)"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                          )}
                          {appt.status !== "cancelado" &&
                            appt.status !== "completado" && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleQuickStatus(appt.id, "cancelado")
                                }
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

      {/* Modal: Cobrar y sumar productos extras */}
      {checkoutAppt && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="booking-panel-enter bg-charcoal border border-espresso rounded-2xl max-w-md w-full p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-sand">
                  Completar y Cobrar
                </h2>
                <p className="text-xs text-stone-400 mt-0.5">
                  Confirmá el medio de pago y sumá productos si llevó extras.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutAppt(null)}
                className="p-1.5 text-stone-400 hover:text-sand"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="text-xs text-stone-400">Medio de pago</label>
              <select
                value={checkoutPayment}
                onChange={(e) =>
                  setCheckoutPayment(e.target.value as PaymentMethod)
                }
                className="w-full bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
              >
                <option value="efectivo">Efectivo</option>
                <option value="mercado_pago">Mercado Pago</option>
                <option value="transferencia">Transferencia</option>
                <option value="tarjeta">Tarjeta</option>
              </select>
            </div>

            {activeProducts.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs text-stone-400 inline-flex items-center gap-1.5">
                  <ShoppingBag className="w-3.5 h-3.5 text-brass" /> Sumar
                  productos (descuenta stock automático)
                </p>
                <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                  {activeProducts.map((prod) => {
                    const qty = extraQuantities[prod.id] ?? 0;
                    return (
                      <div
                        key={prod.id}
                        className="flex items-center justify-between gap-2 rounded-lg bg-obsidian border border-espresso px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-sand truncate">
                            {prod.name}
                          </p>
                          <p className="text-[11px] text-stone-400">
                            {formatARS(prod.priceArs)} • Stock: {prod.stock}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setExtraQuantities((prev) => ({
                                ...prev,
                                [prod.id]: Math.max(0, (prev[prod.id] ?? 0) - 1),
                              }))
                            }
                            className="w-7 h-7 rounded-md bg-espresso text-sand text-sm font-bold"
                          >
                            -
                          </button>
                          <span className="w-5 text-center font-mono text-xs text-sand">
                            {qty}
                          </span>
                          <button
                            type="button"
                            disabled={prod.stock > 0 && qty >= prod.stock}
                            onClick={() =>
                              setExtraQuantities((prev) => ({
                                ...prev,
                                [prod.id]: (prev[prod.id] ?? 0) + 1,
                              }))
                            }
                            className="w-7 h-7 rounded-md bg-brass text-obsidian text-sm font-bold disabled:opacity-40"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="rounded-xl bg-obsidian/80 border border-espresso p-3.5 space-y-1.5 text-xs">
              <div className="flex justify-between text-stone-300">
                <span>Servicio</span>
                <span>{formatARS(checkoutAppt.priceArs)}</span>
              </div>
              {checkoutPaidDeposit > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>Seña ya pagada</span>
                  <span>- {formatARS(checkoutPaidDeposit)}</span>
                </div>
              )}
              {checkoutExtrasTotal > 0 && (
                <div className="flex justify-between text-brass-light">
                  <span>Productos extras</span>
                  <span>+ {formatARS(checkoutExtrasTotal)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold text-sand pt-1.5 border-t border-espresso">
                <span>A cobrar ahora en Caja</span>
                <span className="text-brass">
                  {formatARS(checkoutRemainingService + checkoutExtrasTotal)}
                </span>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCheckoutAppt(null)}
                className="px-4 py-2.5 rounded-xl bg-espresso text-stone-300 text-sm"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={checkoutBusy}
                onClick={() => void handleFinalizeCheckout()}
                className="flex-1 py-2.5 rounded-xl bg-brass hover:bg-brass-light text-obsidian font-semibold text-sm disabled:opacity-60"
              >
                {checkoutBusy ? "Registrando..." : "Finalizar y cobrar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Reprogramar Turno */}
      {rescheduleAppt && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveReschedule}
            className="booking-panel-enter bg-charcoal border border-espresso rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-sand">Reprogramar Turno</h2>
              <button
                type="button"
                onClick={() => setRescheduleAppt(null)}
                className="p-1.5 text-stone-400 hover:text-sand"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs text-stone-400">Fecha</span>
                <input
                  type="date"
                  required
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="w-full bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-stone-400">Hora</span>
                <input
                  type="time"
                  required
                  value={editTime}
                  onChange={(e) => setEditTime(e.target.value)}
                  className="w-full bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs text-stone-400">Barbero</span>
              <select
                value={editBarberId}
                onChange={(e) => setEditBarberId(e.target.value)}
                className="w-full bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
              >
                {barbers.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-stone-400">Notas</span>
              <textarea
                rows={2}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                className="w-full bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand resize-none"
              />
            </label>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setRescheduleAppt(null)}
                className="px-4 py-2.5 rounded-xl bg-espresso text-stone-300 text-sm"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={rescheduleBusy}
                className="flex-1 py-2.5 rounded-xl bg-brass hover:bg-brass-light text-obsidian font-semibold text-sm disabled:opacity-60"
              >
                {rescheduleBusy ? "Guardando..." : "Guardar cambios"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
