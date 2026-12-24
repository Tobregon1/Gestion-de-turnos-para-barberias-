"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Loader2,
  MessageCircle,
  RefreshCw,
  Scissors,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  buildCalendarICS,
  formatDateLongES,
  type ShopScheduleSettings,
} from "@/lib/booking";
import { buildWhatsAppLink, formatARS } from "@/lib/utils";

interface BookingDetail {
  id: string;
  bookingCode: string;
  manageToken: string;
  status: string;
  appointmentDate: string;
  startTime: string;
  serviceId: string | null;
  serviceName: string;
  durationMinutes: number;
  barberId: string | null;
  barberName: string;
  barberSpecialty: string;
  barberPhone: string;
  clientFirstName: string;
  priceArs: number;
  depositAmountArs: number;
  depositStatus: string;
  paymentMethod: string;
  notes: string;
  canModify: boolean;
  cancellationHoursBefore: number;
  shopName: string;
  shopAddress: string;
}

interface BarberOption {
  id: string;
  name: string;
  specialty: string;
}

interface SlotItem {
  time: string;
  available: boolean;
}

export default function ManageBookingClient({ token }: { token: string }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const [todayISO, setTodayISO] = useState("");
  const [barbers, setBarbers] = useState<BarberOption[]>([]);
  const [settings, setSettings] = useState<ShopScheduleSettings | null>(null);
  const [mpBanner, setMpBanner] = useState<string | null>(null);

  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [newDate, setNewDate] = useState("");
  const [newBarberId, setNewBarberId] = useState<string>("any");
  const [newTime, setNewTime] = useState("");
  const [slots, setSlots] = useState<SlotItem[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const loadBooking = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/public/bookings/${token}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok || !json.data) {
        setError(json.error ?? "No encontramos esa reserva.");
        return;
      }
      setBooking(json.data);
      setTodayISO(json.todayISO ?? "");
      setBarbers(json.barbers ?? []);
      setSettings(json.settings ?? null);
      setNewDate(json.data.appointmentDate);
      setNewBarberId(json.data.barberId ?? "any");
    } catch {
      setError("Error de conexión al consultar tu turno.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadBooking();
    const mp = new URLSearchParams(window.location.search).get("mp");
    if (mp === "success") {
      setMpBanner("¡Pago recibido! Tu seña se está confirmando en el sistema.");
    } else if (mp === "pending") {
      setMpBanner("Tu pago de seña está pendiente de acreditación.");
    } else if (mp === "failure") {
      setMpBanner("El pago de la seña no se completó. Podés coordinarlo por WhatsApp.");
    }
  }, [loadBooking]);

  useEffect(() => {
    if (!rescheduleOpen || !booking?.serviceId || !newDate) return;
    let active = true;
    async function loadSlots() {
      setLoadingSlots(true);
      setNewTime("");
      try {
        const params = new URLSearchParams({
          date: newDate,
          serviceId: booking!.serviceId!,
          barberId: newBarberId,
          excludeAppointmentId: booking!.id,
        });
        const res = await fetch(
          `/api/public/availability?${params.toString()}`,
          { cache: "no-store" }
        );
        const json = await res.json();
        if (active) setSlots(json.slots ?? []);
      } catch {
        if (active) setSlots([]);
      } finally {
        if (active) setLoadingSlots(false);
      }
    }
    void loadSlots();
    return () => {
      active = false;
    };
  }, [rescheduleOpen, booking, newDate, newBarberId]);

  const handleCancel = async () => {
    if (!booking) return;
    setBusyAction(true);
    try {
      const res = await fetch(`/api/public/bookings/${token}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel" }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error ?? "No se pudo cancelar el turno");
        return;
      }
      toast.success("Turno cancelado correctamente");
      setConfirmCancel(false);
      await loadBooking();
    } catch {
      toast.error("Error de red al cancelar");
    } finally {
      setBusyAction(false);
    }
  };

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDate || !newTime) {
      toast.error("Elegí una fecha y un horario disponible");
      return;
    }
    setBusyAction(true);
    try {
      const res = await fetch(`/api/public/bookings/${token}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reschedule",
          appointmentDate: newDate,
          startTime: newTime,
          barberId: newBarberId,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error ?? "No se pudo reprogramar");
        return;
      }
      toast.success("¡Tu turno fue reprogramado!");
      setRescheduleOpen(false);
      await loadBooking();
    } catch {
      toast.error("Error de red al reprogramar");
    } finally {
      setBusyAction(false);
    }
  };

  const handleDownloadICS = () => {
    if (!booking) return;
    const ics = buildCalendarICS({
      bookingCode: booking.bookingCode,
      shopName: booking.shopName,
      shopAddress: booking.shopAddress,
      serviceName: booking.serviceName,
      barberName: booking.barberName,
      appointmentDate: booking.appointmentDate,
      startTime: booking.startTime,
      durationMinutes: booking.durationMinutes,
    });
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `turno-${booking.bookingCode.toLowerCase()}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-dvh bg-obsidian text-sand flex flex-col">
      <header className="border-b border-espresso bg-charcoal/80 backdrop-blur-sm">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/reservar" className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-brass flex items-center justify-center text-obsidian">
              <Scissors className="w-5 h-5" />
            </div>
            <div>
              <p className="font-display font-bold text-lg leading-none text-sand">
                {booking?.shopName ?? "Barber Club"}
              </p>
              <p className="text-[11px] text-stone-400 mt-0.5">
                Gestión de Turno
              </p>
            </div>
          </Link>
          <Link
            href="/reservar"
            className="text-xs text-brass-light hover:underline"
          >
            Nueva reserva
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {loading ? (
          <div className="bg-charcoal border border-espresso rounded-2xl p-10 flex flex-col items-center gap-3 text-stone-400">
            <Loader2 className="w-6 h-6 animate-spin text-brass" />
            <p className="text-sm">Cargando los datos de tu turno...</p>
          </div>
        ) : error || !booking ? (
          <div className="bg-charcoal border border-espresso rounded-2xl p-8 text-center space-y-4">
            <p className="text-lg font-semibold text-sand">
              {error ?? "Reserva no encontrada"}
            </p>
            <Link
              href="/reservar"
              className="inline-flex px-5 py-2.5 rounded-xl bg-brass text-obsidian font-semibold text-sm"
            >
              Sacar un nuevo turno
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {mpBanner && (
              <div className="rounded-xl bg-sky-500/15 border border-sky-500/30 p-4 text-sm text-sky-200">
                {mpBanner}
              </div>
            )}

            <div className="booking-panel-enter bg-charcoal border border-espresso rounded-2xl overflow-hidden">
              <div className="p-6 border-b border-dashed border-espresso flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-stone-400">
                    Turno #{booking.bookingCode}
                  </p>
                  <h1 className="text-2xl font-bold text-sand mt-0.5">
                    Hola, {booking.clientFirstName}
                  </h1>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-semibold capitalize ${
                    booking.status === "confirmado"
                      ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                      : booking.status === "cancelado"
                        ? "bg-red-500/15 text-red-400 border border-red-500/30"
                        : booking.status === "completado"
                          ? "bg-brass/20 text-brass-light border border-brass/40"
                          : "bg-espresso text-sand"
                  }`}
                >
                  {booking.status}
                </span>
              </div>

              <div className="p-6 space-y-3.5 text-sm">
                <div className="flex justify-between gap-4">
                  <span className="text-stone-400">Servicio</span>
                  <span className="font-semibold text-sand text-right">
                    {booking.serviceName} ({booking.durationMinutes} min)
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-stone-400">Barbero</span>
                  <span className="text-sand">{booking.barberName}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-stone-400">Fecha</span>
                  <span className="text-sand capitalize">
                    {formatDateLongES(booking.appointmentDate)}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-stone-400">Horario</span>
                  <span className="font-mono font-semibold text-brass-light">
                    {booking.startTime} hs
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-stone-400">Total</span>
                  <span className="font-bold text-brass">
                    {formatARS(booking.priceArs)}
                  </span>
                </div>
                {booking.depositAmountArs > 0 && (
                  <div className="flex justify-between gap-4">
                    <span className="text-stone-400">Seña</span>
                    <span className="text-sky-300 capitalize">
                      {formatARS(booking.depositAmountArs)} (
                      {booking.depositStatus})
                    </span>
                  </div>
                )}
              </div>

              <div className="px-6 pb-6 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleDownloadICS}
                    className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-obsidian border border-espresso hover:border-brass/60 text-sm font-medium text-sand"
                  >
                    <CalendarPlus className="w-4 h-4 text-brass" />
                    Calendario (.ics)
                  </button>
                  {booking.barberPhone && (
                    <a
                      href={buildWhatsAppLink(
                        booking.barberPhone,
                        `Hola ${booking.barberName}, te escribo por mi turno #${booking.bookingCode} del ${booking.appointmentDate} a las ${booking.startTime} hs.`
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600/20 border border-emerald-500/30 text-sm font-medium text-emerald-300"
                    >
                      <MessageCircle className="w-4 h-4" />
                      WhatsApp
                    </a>
                  )}
                </div>

                {booking.canModify ? (
                  <div className="pt-2 border-t border-espresso space-y-3">
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setRescheduleOpen((v) => !v);
                          setConfirmCancel(false);
                        }}
                        className="inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-brass hover:bg-brass-light text-obsidian font-semibold text-sm"
                      >
                        <RefreshCw className="w-4 h-4" />
                        Reprogramar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmCancel((v) => !v);
                          setRescheduleOpen(false);
                        }}
                        className="inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-red-500/15 border border-red-500/30 hover:bg-red-500/25 text-red-300 font-semibold text-sm"
                      >
                        <XCircle className="w-4 h-4" />
                        Cancelar turno
                      </button>
                    </div>

                    {confirmCancel && (
                      <div className="rounded-xl bg-red-950/40 border border-red-500/30 p-4 space-y-3">
                        <p className="text-xs text-red-200">
                          ¿Confirmás que querés cancelar tu turno del{" "}
                          <strong>{formatDateLongES(booking.appointmentDate)}</strong>{" "}
                          a las <strong>{booking.startTime} hs</strong>? El horario
                          quedará libre para otro cliente.
                        </p>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => void handleCancel()}
                            className="flex-1 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold"
                          >
                            {busyAction ? "Cancelando..." : "Sí, cancelar turno"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmCancel(false)}
                            className="px-4 py-2 rounded-lg bg-espresso text-stone-300 text-xs"
                          >
                            Volver
                          </button>
                        </div>
                      </div>
                    )}

                    {rescheduleOpen && (
                      <form
                        onSubmit={handleReschedule}
                        className="rounded-xl bg-obsidian/90 border border-espresso p-4 space-y-4"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <label className="block space-y-1">
                            <span className="text-xs text-stone-400 inline-flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5 text-brass" /> Nueva
                              fecha
                            </span>
                            <input
                              type="date"
                              min={todayISO}
                              value={newDate}
                              onChange={(e) => setNewDate(e.target.value)}
                              className="w-full bg-charcoal border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
                            />
                          </label>
                          <label className="block space-y-1">
                            <span className="text-xs text-stone-400">Barbero</span>
                            <select
                              value={newBarberId}
                              onChange={(e) => setNewBarberId(e.target.value)}
                              className="w-full bg-charcoal border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
                            >
                              <option value="any">Cualquiera disponible</option>
                              {barbers.map((b) => (
                                <option key={b.id} value={b.id}>
                                  {b.name}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>

                        <div className="space-y-2">
                          <span className="text-xs text-stone-400 inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-brass" /> Horarios
                            disponibles
                          </span>
                          {loadingSlots ? (
                            <p className="text-xs text-stone-400">
                              Buscando horarios...
                            </p>
                          ) : slots.filter((s) => s.available).length === 0 ? (
                            <p className="text-xs text-stone-400">
                              No hay horarios disponibles ese día.
                            </p>
                          ) : (
                            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                              {slots
                                .filter((s) => s.available)
                                .map((slot) => (
                                  <button
                                    key={slot.time}
                                    type="button"
                                    onClick={() => setNewTime(slot.time)}
                                    className={`py-2 rounded-lg font-mono text-xs border ${
                                      newTime === slot.time
                                        ? "bg-brass border-brass text-obsidian font-bold"
                                        : "bg-charcoal border-espresso text-sand"
                                    }`}
                                  >
                                    {slot.time}
                                  </button>
                                ))}
                            </div>
                          )}
                        </div>

                        <button
                          type="submit"
                          disabled={busyAction || !newTime}
                          className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-brass hover:bg-brass-light disabled:opacity-50 text-obsidian font-semibold text-sm"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          {busyAction
                            ? "Guardando cambio..."
                            : "Confirmar nuevo horario"}
                        </button>
                      </form>
                    )}
                  </div>
                ) : (
                  (booking.status === "pendiente" ||
                    booking.status === "confirmado") && (
                    <p className="text-xs text-stone-400 text-center pt-2 border-t border-espresso">
                      Los cambios online se permiten hasta{" "}
                      {booking.cancellationHoursBefore ??
                        settings?.cancellationHoursBefore ??
                        2}{" "}
                      hs antes del turno. Si necesitás avisar algo, escribinos por
                      WhatsApp.
                    </p>
                  )
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
