"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  Loader2,
  MapPin,
  MessageCircle,
  Scissors,
  Sparkles,
  User,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  BookedInterval,
  buildCalendarICS,
  computeAvailabilitySlots,
  computeDepositAmount,
  DEFAULT_SHOP_SETTINGS,
  formatBookingCode,
  formatDateLongES,
  formatScheduleSummary,
  isClosedDate,
  normalizePhone,
  type ShopScheduleSettings,
  timeToMinutes,
} from "@/lib/booking";
import { PaymentMethod, publicBookingSchema } from "@/lib/validations";
import { buildWhatsAppLink, formatARS, getTodayISO } from "@/lib/utils";
import { useBarberStore } from "@/store/useBarberStore";

interface PublicService {
  id: string;
  name: string;
  priceArs: number;
  durationMinutes: number;
}

interface PublicBarber {
  id: string;
  name: string;
  specialty: string;
}

interface TimeSlot {
  time: string;
  available: boolean;
  period: "manana" | "tarde";
}

interface BookingReceipt {
  id: string;
  bookingCode: string;
  manageToken?: string;
  status: string;
  appointmentDate: string;
  startTime: string;
  durationMinutes: number;
  priceArs: number;
  depositAmountArs?: number;
  depositStatus?: string;
  checkoutUrl?: string | null;
  paymentMethod: PaymentMethod;
  serviceName: string;
  barberName: string;
  barberSpecialty?: string;
  barberPhone?: string;
  shopName?: string;
  shopAddress?: string;
  cancellationHoursBefore?: number;
  clientName: string;
  clientPhone: string;
  notes?: string;
}

const PAYMENT_OPTIONS: { value: PaymentMethod; label: string }[] = [
  { value: "efectivo", label: "Efectivo" },
  { value: "mercado_pago", label: "Mercado Pago" },
  { value: "transferencia", label: "Transferencia" },
  { value: "tarjeta", label: "Tarjeta" },
];

const STEPS = [
  { id: 1, label: "Servicio" },
  { id: 2, label: "Barbero" },
  { id: 3, label: "Fecha y Hora" },
  { id: 4, label: "Tus Datos" },
] as const;

const SHORT_WEEKDAYS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const SHORT_MONTHS = [
  "Ene",
  "Feb",
  "Mar",
  "Abr",
  "May",
  "Jun",
  "Jul",
  "Ago",
  "Sep",
  "Oct",
  "Nov",
  "Dic",
];

function addDaysISO(baseISO: string, days: number): string {
  const [y, m, d] = baseISO.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days, 12, 0, 0));
  return dt.toISOString().split("T")[0];
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function getNextOpenDateISO(
  fromISO: string,
  settings: ShopScheduleSettings,
  blockedDates: string[]
): string {
  let candidate = fromISO;
  for (let i = 0; i < 14; i++) {
    const isBlocked = blockedDates.includes(candidate);
    if (!isBlocked && !isClosedDate(candidate, settings.weeklySchedule)) {
      return candidate;
    }
    candidate = addDaysISO(candidate, 1);
  }
  return fromISO;
}

export default function BookingWizard() {
  const localStore = useBarberStore();

  const [mode, setMode] = useState<"postgres" | "localstorage">("postgres");
  const [todayISO, setTodayISO] = useState<string>(() => getTodayISO());
  const [settings, setSettings] = useState<ShopScheduleSettings>(
    DEFAULT_SHOP_SETTINGS
  );
  const [blockedDates, setBlockedDates] = useState<string[]>([]);
  const [mercadoPagoReady, setMercadoPagoReady] = useState(false);
  const [services, setServices] = useState<PublicService[]>([]);
  const [barbers, setBarbers] = useState<PublicBarber[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [optionsError, setOptionsError] = useState<string | null>(null);

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [serviceId, setServiceId] = useState<string>("");
  const [barberId, setBarberId] = useState<string>("any");
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getNextOpenDateISO(getTodayISO(), DEFAULT_SHOP_SETTINGS, [])
  );
  const [selectedTime, setSelectedTime] = useState<string>("");

  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [dateClosed, setDateClosed] = useState(false);
  const availabilityCacheRef = useRef<
    Map<string, { closed: boolean; slots: TimeSlot[]; at: number }>
  >(new Map());

  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("efectivo");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<BookingReceipt | null>(null);

  useEffect(() => {
    let active = true;
    async function loadOptions() {
      setLoadingOptions(true);
      setOptionsError(null);
      try {
        const res = await fetch("/api/public/booking-options", {
          cache: "no-store",
        });
        if (!res.ok) {
          throw new Error("No se pudieron cargar las opciones de reserva");
        }
        const json = await res.json();
        if (!active) return;

        const serverToday = json.todayISO || getTodayISO();
        const liveSettings: ShopScheduleSettings =
          json.settings ?? DEFAULT_SHOP_SETTINGS;
        const liveBlocked: string[] = json.blockedDates ?? [];

        setTodayISO(serverToday);
        setSettings(liveSettings);
        setBlockedDates(liveBlocked);
        setMercadoPagoReady(Boolean(json.mercadoPagoReady));
        setSelectedDate((prev) =>
          getNextOpenDateISO(
            prev < serverToday ? serverToday : prev,
            liveSettings,
            liveBlocked
          )
        );

        if (json.mode === "postgres") {
          setMode("postgres");
          setServices(json.services ?? []);
          setBarbers(json.barbers ?? []);
        } else {
          setMode("localstorage");
          setServices(
            localStore.services
              .filter((s) => s.active)
              .map((s) => ({
                id: s.id,
                name: s.name,
                priceArs: s.priceArs,
                durationMinutes: s.durationMinutes,
              }))
          );
          setBarbers(
            localStore.barbers
              .filter((b) => b.active)
              .map((b) => ({
                id: b.id,
                name: b.name,
                specialty: b.specialty,
              }))
          );
        }
      } catch (err) {
        if (!active) return;
        setOptionsError(
          err instanceof Error
            ? err.message
            : "Error al conectar con la barbería"
        );
      } finally {
        if (active) setLoadingOptions(false);
      }
    }

    void loadOptions();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedService = useMemo(
    () => services.find((s) => s.id === serviceId) ?? null,
    [services, serviceId]
  );

  const selectedBarber = useMemo(
    () =>
      barberId === "any"
        ? null
        : (barbers.find((b) => b.id === barberId) ?? null),
    [barbers, barberId]
  );

  const estimatedDeposit = useMemo(
    () =>
      selectedService
        ? computeDepositAmount(selectedService.priceArs, settings)
        : 0,
    [selectedService, settings]
  );

  const upcomingDates = useMemo(() => {
    const list: {
      iso: string;
      weekday: string;
      dayNum: number;
      month: string;
      closed: boolean;
      isToday: boolean;
    }[] = [];

    for (let i = 0; i < 14; i++) {
      const iso = addDaysISO(todayISO, i);
      const [y, m, d] = iso.split("-").map(Number);
      const utcDate = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
      const closed =
        blockedDates.includes(iso) ||
        isClosedDate(iso, settings.weeklySchedule);
      list.push({
        iso,
        weekday: SHORT_WEEKDAYS[utcDate.getUTCDay()],
        dayNum: d,
        month: SHORT_MONTHS[m - 1],
        closed,
        isToday: i === 0,
      });
    }
    return list;
  }, [todayISO, blockedDates, settings.weeklySchedule]);

  const maxDateISO = useMemo(
    () => addDaysISO(todayISO, settings.maxAdvanceDays),
    [todayISO, settings.maxAdvanceDays]
  );

  const fetchAvailability = useCallback(
    async (date: string, svcId: string, barbId: string, force = false) => {
      if (!svcId || !date) return;

      const cacheKey = `${date}|${svcId}|${barbId}`;
      const cached = availabilityCacheRef.current.get(cacheKey);
      if (!force && cached && Date.now() - cached.at < 30_000) {
        setDateClosed(cached.closed);
        setSlots(cached.slots);
        setLoadingSlots(false);
        return;
      }

      setLoadingSlots(true);
      setDateClosed(
        blockedDates.includes(date) ||
          isClosedDate(date, settings.weeklySchedule)
      );

      if (mode === "localstorage") {
        const svc = localStore.services.find((s) => s.id === svcId);
        const bookedIntervals: BookedInterval[] = localStore.appointments
          .filter((a) => a.appointmentDate === date && a.status !== "cancelado")
          .map((a) => {
            const apptSvc = localStore.services.find((s) => s.id === a.serviceId);
            const start = timeToMinutes(a.startTime);
            return {
              barberId: a.barberId,
              startMinutes: start,
              endMinutes: start + (apptSvc?.durationMinutes ?? 30),
            };
          });

        const computed = computeAvailabilitySlots({
          dateISO: date,
          serviceDurationMinutes: svc?.durationMinutes ?? 30,
          activeBarberIds: localStore.barbers
            .filter((b) => b.active)
            .map((b) => b.id),
          selectedBarberId: barbId,
          bookedIntervals,
          settings,
        });

        setSlots(
          computed.map(({ time, available, period }) => ({
            time,
            available,
            period,
          }))
        );
        setLoadingSlots(false);
        return;
      }

      try {
        const params = new URLSearchParams({
          date,
          serviceId: svcId,
          barberId: barbId,
        });
        const res = await fetch(
          `/api/public/availability?${params.toString()}`,
          { cache: "no-store" }
        );
        if (!res.ok) {
          throw new Error("No se pudo consultar la disponibilidad");
        }
        const json = await res.json();
        const nextClosed = Boolean(json.closed);
        const nextSlots: TimeSlot[] = json.slots ?? [];
        availabilityCacheRef.current.set(cacheKey, {
          closed: nextClosed,
          slots: nextSlots,
          at: Date.now(),
        });
        setDateClosed(nextClosed);
        setSlots(nextSlots);
      } catch {
        toast.error("No pudimos actualizar los horarios disponibles");
        setSlots([]);
      } finally {
        setLoadingSlots(false);
      }
    },
    [
      mode,
      blockedDates,
      settings,
      localStore.appointments,
      localStore.barbers,
      localStore.services,
    ]
  );

  useEffect(() => {
    if (step >= 3 && serviceId && selectedDate) {
      void fetchAvailability(selectedDate, serviceId, barberId);
    }
  }, [step, serviceId, barberId, selectedDate, fetchAvailability]);

  const morningSlots = useMemo(
    () => slots.filter((s) => s.period === "manana"),
    [slots]
  );
  const afternoonSlots = useMemo(
    () => slots.filter((s) => s.period === "tarde"),
    [slots]
  );
  const hasAnyAvailableSlot = useMemo(
    () => slots.some((s) => s.available),
    [slots]
  );

  const handleSelectService = (id: string) => {
    setServiceId(id);
    setSelectedTime("");
    setStep(2);
  };

  const handleSelectBarber = (id: string) => {
    setBarberId(id);
    setSelectedTime("");
    setStep(3);
  };

  const handleSelectDate = (iso: string) => {
    setSelectedDate(iso);
    setSelectedTime("");
  };

  const handleJumpNextOpenDay = () => {
    const next = getNextOpenDateISO(
      addDaysISO(selectedDate, 1),
      settings,
      blockedDates
    );
    if (next <= maxDateISO) {
      handleSelectDate(next);
    }
  };

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();

    const parsed = publicBookingSchema.safeParse({
      serviceId,
      barberId,
      appointmentDate: selectedDate,
      startTime: selectedTime,
      clientName,
      clientPhone,
      paymentMethod,
      notes,
    });

    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Revisá tus datos");
      return;
    }

    setSubmitting(true);

    if (mode === "localstorage") {
      const svc = selectedService;
      const chosenBarber =
        barberId === "any"
          ? barbers[0]
          : (barbers.find((b) => b.id === barberId) ?? barbers[0]);

      if (!svc || !chosenBarber) {
        setSubmitting(false);
        toast.error("Faltan datos del servicio o barbero");
        return;
      }

      const normalized = normalizePhone(parsed.data.clientPhone);
      let existingClient = localStore.clients.find(
        (c) => normalizePhone(c.phone) === normalized
      );

      if (!existingClient) {
        await localStore.addClient({
          fullName: parsed.data.clientName,
          phone: normalized,
          notes: parsed.data.notes,
        });
        existingClient = useBarberStore
          .getState()
          .clients.find((c) => normalizePhone(c.phone) === normalized);
      }

      await localStore.addAppointment({
        clientId: existingClient?.id ?? crypto.randomUUID(),
        barberId: chosenBarber.id,
        serviceId: svc.id,
        appointmentDate: parsed.data.appointmentDate,
        startTime: parsed.data.startTime,
        priceArs: svc.priceArs,
        paymentMethod: parsed.data.paymentMethod,
        notes: parsed.data.notes,
      });

      const created = useBarberStore.getState().appointments.at(-1);
      const id = created?.id ?? crypto.randomUUID();

      setReceipt({
        id,
        bookingCode: formatBookingCode(id),
        status: "pendiente",
        appointmentDate: parsed.data.appointmentDate,
        startTime: parsed.data.startTime,
        durationMinutes: svc.durationMinutes,
        priceArs: svc.priceArs,
        paymentMethod: parsed.data.paymentMethod,
        serviceName: svc.name,
        barberName: chosenBarber.name,
        barberSpecialty: chosenBarber.specialty,
        shopName: settings.shopName,
        shopAddress: settings.shopAddress,
        clientName: parsed.data.clientName,
        clientPhone: parsed.data.clientPhone,
        notes: parsed.data.notes,
      });
      setSubmitting(false);
      toast.success("¡Tu turno quedó reservado!");
      return;
    }

    try {
      const res = await fetch("/api/public/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const json = await res.json();

      if (res.status === 409) {
        toast.error(
          json.error ??
            "Ese horario acaba de ser tomado. Elegí otro disponible."
        );
        setSelectedTime("");
        setStep(3);
        void fetchAvailability(selectedDate, serviceId, barberId, true);
        return;
      }

      if (!res.ok || !json.data) {
        toast.error(json.error ?? "No se pudo confirmar la reserva");
        return;
      }

      setReceipt(json.data);
      toast.success("¡Reserva confirmada!");
    } catch {
      toast.error("Error de conexión al confirmar la reserva");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadICS = () => {
    if (!receipt) return;
    const icsContent = buildCalendarICS({
      bookingCode: receipt.bookingCode,
      shopName: receipt.shopName ?? settings.shopName,
      shopAddress: receipt.shopAddress ?? settings.shopAddress,
      serviceName: receipt.serviceName,
      barberName: receipt.barberName,
      appointmentDate: receipt.appointmentDate,
      startTime: receipt.startTime,
      durationMinutes: receipt.durationMinutes,
    });
    const blob = new Blob([icsContent], {
      type: "text/calendar;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `turno-${receipt.bookingCode.toLowerCase()}.ics`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleReset = () => {
    setReceipt(null);
    setStep(1);
    setServiceId("");
    setBarberId("any");
    setSelectedDate(getNextOpenDateISO(todayISO, settings, blockedDates));
    setSelectedTime("");
    setNotes("");
  };

  const canNavigateToStep = (targetStep: 1 | 2 | 3 | 4): boolean => {
    if (targetStep === 1) return true;
    if (targetStep === 2) return Boolean(serviceId);
    if (targetStep === 3) return Boolean(serviceId);
    if (targetStep === 4) return Boolean(serviceId && selectedDate && selectedTime);
    return false;
  };

  if (receipt) {
    const managePath = receipt.manageToken
      ? `/reservar/turno/${receipt.manageToken}`
      : null;

    const whatsappConfirmLink = receipt.barberPhone
      ? buildWhatsAppLink(
          receipt.barberPhone,
          `Hola ${receipt.barberName}, acabo de reservar mi turno online (#${receipt.bookingCode}): ${receipt.serviceName} el ${formatDateLongES(receipt.appointmentDate)} a las ${receipt.startTime} hs. Soy ${receipt.clientName}.`
        )
      : null;

    return (
      <div className="min-h-dvh bg-obsidian text-sand flex flex-col">
        <header className="border-b border-espresso bg-charcoal/70 backdrop-blur-sm pt-[env(safe-area-inset-top)]">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-brass flex items-center justify-center text-obsidian">
                <Scissors className="w-5 h-5" />
              </div>
              <div>
                <p className="font-display font-bold text-lg leading-none text-sand">
                  {receipt.shopName ?? settings.shopName}
                </p>
                <p className="text-[11px] text-stone-400 mt-0.5">
                  Turnos Online
                </p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12">
          <div className="booking-panel-enter bg-charcoal border border-espresso rounded-2xl overflow-hidden shadow-2xl shadow-black/40">
            <div className="p-6 sm:p-8 text-center border-b border-dashed border-espresso">
              <div className="w-14 h-14 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <p className="text-xs uppercase tracking-[0.2em] text-brass-light font-semibold">
                Reserva Registrada
              </p>
              <h1 className="text-3xl font-bold text-sand mt-1.5">
                ¡Te esperamos, {receipt.clientName.split(" ")[0]}!
              </h1>
              <p className="text-sm text-stone-400 mt-2">
                Guardá este comprobante. Tu turno ya figura en la agenda de la
                barbería.
              </p>
              <div className="inline-flex items-center gap-2 mt-4 px-3.5 py-1.5 rounded-full bg-obsidian border border-espresso">
                <span className="text-xs text-stone-400">Código</span>
                <span className="font-mono text-sm font-semibold text-brass-light tracking-wider select-text">
                  #{receipt.bookingCode}
                </span>
              </div>
            </div>

            {Boolean(receipt.depositAmountArs && receipt.depositAmountArs > 0) && (
              <div className="mx-6 sm:mx-8 mt-6 rounded-xl bg-sky-500/10 border border-sky-500/30 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-sky-300">
                    Seña para confirmar tu lugar
                  </span>
                  <span className="font-mono font-bold text-sky-200">
                    {formatARS(receipt.depositAmountArs ?? 0)}
                  </span>
                </div>
                {receipt.checkoutUrl ? (
                  <a
                    href={receipt.checkoutUrl}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-obsidian font-semibold text-sm transition-colors"
                  >
                    <CreditCard className="w-4 h-4" />
                    Pagar seña con Mercado Pago
                  </a>
                ) : (
                  <p className="text-xs text-stone-300">
                    Coordiná el pago de la seña por WhatsApp para dejar tu turno
                    confirmado.
                  </p>
                )}
              </div>
            )}

            <div className="p-6 sm:p-8 space-y-4 text-sm">
              <div className="flex items-start justify-between gap-4">
                <span className="text-stone-400">Servicio</span>
                <div className="text-right">
                  <p className="font-semibold text-sand">
                    {receipt.serviceName}
                  </p>
                  <p className="text-xs text-stone-400">
                    {receipt.durationMinutes} minutos
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4">
                <span className="text-stone-400">Barbero</span>
                <span className="font-medium text-sand">
                  {receipt.barberName}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4">
                <span className="text-stone-400">Fecha</span>
                <span className="font-medium text-sand capitalize">
                  {formatDateLongES(receipt.appointmentDate)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4">
                <span className="text-stone-400">Horario</span>
                <span className="font-mono font-semibold text-brass-light">
                  {receipt.startTime} hs
                </span>
              </div>

              <div className="flex items-center justify-between gap-4">
                <span className="text-stone-400">Forma de pago</span>
                <span className="capitalize text-sand">
                  {receipt.paymentMethod.replace("_", " ")}
                </span>
              </div>

              {(receipt.shopAddress || settings.shopAddress) && (
                <div className="flex items-start justify-between gap-4">
                  <span className="text-stone-400">Dirección</span>
                  <span className="text-right text-stone-200">
                    {receipt.shopAddress || settings.shopAddress}
                  </span>
                </div>
              )}

              {receipt.notes && (
                <div className="pt-2 border-t border-espresso">
                  <p className="text-xs text-stone-400 mb-1">Tus notas</p>
                  <p className="text-stone-200">{receipt.notes}</p>
                </div>
              )}

              <div className="pt-4 border-t border-espresso flex items-center justify-between">
                <span className="text-stone-300 font-medium">
                  Total estimado
                </span>
                <span className="text-xl font-bold text-brass">
                  {formatARS(receipt.priceArs)}
                </span>
              </div>
            </div>

            <div className="px-6 sm:px-8 pb-6 sm:pb-8 space-y-3">
              {managePath && (
                <div className="rounded-xl bg-obsidian/80 border border-espresso p-3.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-sand">
                      ¿Necesitás reprogramar o cancelar?
                    </p>
                    <p className="text-[11px] text-stone-400">
                      Podés gestionarlo hasta{" "}
                      {receipt.cancellationHoursBefore ??
                        settings.cancellationHoursBefore}{" "}
                      hs antes del turno.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Link
                      href={managePath}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-espresso hover:bg-stone-800 text-xs font-medium text-brass-light"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Ver turno
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        const url = `${window.location.origin}${managePath}`;
                        void navigator.clipboard
                          ?.writeText(url)
                          .then(() => toast.success("Link del turno copiado"));
                      }}
                      className="p-1.5 rounded-lg bg-espresso hover:bg-stone-800 text-stone-300"
                      title="Copiar enlace de autogestión"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleDownloadICS}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-obsidian border border-espresso hover:border-brass/60 text-sand font-medium text-sm transition-[transform,border-color] duration-150 active:scale-[0.98]"
                >
                  <CalendarPlus className="w-4 h-4 text-brass" />
                  Agregar al calendario
                </button>

                {whatsappConfirmLink && (
                  <a
                    href={whatsappConfirmLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-600/20 border border-emerald-500/30 hover:bg-emerald-600/30 text-emerald-300 font-medium text-sm transition-[transform,background-color] duration-150 active:scale-[0.98]"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Avisar por WhatsApp
                  </a>
                )}
              </div>

              <button
                type="button"
                onClick={handleReset}
                className="w-full py-3 rounded-xl bg-brass hover:bg-brass-light text-obsidian font-semibold text-sm transition-[transform,background-color] duration-150 active:scale-[0.98]"
              >
                Reservar otro turno
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-obsidian text-sand flex flex-col">
      <header className="border-b border-espresso bg-charcoal/80 backdrop-blur-sm sticky top-0 z-20 pt-[env(safe-area-inset-top)]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-brass flex items-center justify-center text-obsidian shrink-0">
              <Scissors className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="font-display font-bold text-lg text-sand leading-none truncate">
                {settings.shopName}
              </p>
              <p className="text-xs text-stone-400 mt-0.5 truncate">
                {formatScheduleSummary(settings.weeklySchedule)}
              </p>
            </div>
          </div>

          <Link
            href="/agenda"
            className="text-xs text-stone-400 hover:text-sand transition-colors px-3 py-1.5 rounded-lg border border-transparent hover:border-espresso shrink-0"
          >
            Acceso barbería
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 pb-[calc(2rem+env(safe-area-inset-bottom))]">
        <div className="mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold text-sand tracking-tight">
            Reservá tu turno
          </h1>
          <p className="text-sm text-stone-400 mt-1.5">
            Elegí tu servicio, tu barbero y el horario que mejor te quede en
            menos de un minuto.
          </p>
          {settings.shopAddress && (
            <p className="text-xs text-stone-400 mt-2 inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-brass" />
              {settings.shopAddress}
            </p>
          )}

          <nav
            aria-label="Pasos de la reserva"
            className="mt-6 grid grid-cols-4 gap-2"
          >
            {STEPS.map((item) => {
              const isCurrent = step === item.id;
              const isCompleted = step > item.id;
              const clickable = canNavigateToStep(item.id);

              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!clickable}
                  onClick={() => clickable && setStep(item.id)}
                  className={`group text-left rounded-xl px-2.5 sm:px-3 py-2.5 border transition-[border-color,background-color] duration-150 ${
                    isCurrent
                      ? "bg-brass/12 border-brass/50"
                      : isCompleted
                        ? "bg-charcoal border-espresso hover:border-brass/40 cursor-pointer"
                        : "bg-charcoal/50 border-espresso/60 opacity-55 cursor-not-allowed"
                  }`}
                >
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    <span
                      className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                        isCurrent
                          ? "bg-brass text-obsidian"
                          : isCompleted
                            ? "bg-emerald-500/20 text-emerald-400"
                            : "bg-espresso text-stone-400"
                      }`}
                    >
                      {isCompleted ? <Check className="w-3 h-3" /> : item.id}
                    </span>
                    <span
                      className={`text-xs font-medium truncate ${
                        isCurrent ? "text-sand" : "text-stone-300"
                      }`}
                    >
                      {item.label}
                    </span>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>

        {loadingOptions ? (
          <div className="bg-charcoal border border-espresso rounded-2xl p-10 flex flex-col items-center justify-center gap-3 text-stone-400">
            <Loader2 className="w-6 h-6 animate-spin text-brass" />
            <p className="text-sm">Cargando servicios y horarios...</p>
          </div>
        ) : optionsError ? (
          <div className="bg-charcoal border border-red-900/50 rounded-2xl p-8 text-center space-y-3">
            <p className="text-sand font-semibold">
              No pudimos cargar la agenda online
            </p>
            <p className="text-sm text-stone-400">{optionsError}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-brass text-obsidian text-sm font-semibold"
            >
              Reintentar
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8">
              {step === 1 && (
                <section
                  key="step-1"
                  className="booking-panel-enter bg-charcoal border border-espresso rounded-2xl p-5 sm:p-6 space-y-4"
                >
                  <div>
                    <h2 className="text-xl font-semibold text-sand">
                      1. Elegí el servicio
                    </h2>
                    <p className="text-xs text-stone-400 mt-1">
                      Seleccioná el corte o tratamiento que querés realizarte.
                    </p>
                  </div>

                  {services.length === 0 ? (
                    <p className="text-sm text-stone-400 py-6">
                      Todavía no hay servicios activos cargados en la barbería.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {services.map((svc) => {
                        const selected = svc.id === serviceId;
                        return (
                          <button
                            key={svc.id}
                            type="button"
                            onClick={() => handleSelectService(svc.id)}
                            className={`w-full text-left rounded-xl p-4 sm:p-5 border flex items-center justify-between gap-4 transition-[transform,border-color,background-color] duration-150 active:scale-[0.985] ${
                              selected
                                ? "bg-brass/12 border-brass"
                                : "bg-obsidian/70 border-espresso hover:border-brass/50"
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-base text-sand">
                                {svc.name}
                              </p>
                              <p className="text-xs text-stone-400 mt-1 inline-flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5 text-brass-light" />
                                {svc.durationMinutes} min
                              </p>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              <span className="text-lg font-bold text-brass">
                                {formatARS(svc.priceArs)}
                              </span>
                              <span
                                className={`w-6 h-6 rounded-full border flex items-center justify-center ${
                                  selected
                                    ? "bg-brass border-brass text-obsidian"
                                    : "border-espresso text-transparent"
                                }`}
                              >
                                <Check className="w-3.5 h-3.5" />
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}

              {step === 2 && (
                <section
                  key="step-2"
                  className="booking-panel-enter bg-charcoal border border-espresso rounded-2xl p-5 sm:p-6 space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-xl font-semibold text-sand">
                        2. Elegí tu barbero
                      </h2>
                      <p className="text-xs text-stone-400 mt-1">
                        Podés elegir tu profesional favorito o el primero
                        disponible.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="inline-flex items-center gap-1.5 text-xs text-stone-400 hover:text-sand px-2.5 py-1.5 rounded-lg border border-espresso"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" /> Volver
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => handleSelectBarber("any")}
                      className={`sm:col-span-2 text-left rounded-xl p-4 border flex items-center justify-between gap-4 transition-[transform,border-color,background-color] duration-150 active:scale-[0.985] ${
                        barberId === "any"
                          ? "bg-brass/12 border-brass"
                          : "bg-obsidian/70 border-espresso hover:border-brass/50"
                      }`}
                    >
                      <div className="flex items-center gap-3.5">
                        <div className="w-11 h-11 rounded-full bg-brass/15 border border-brass/40 text-brass-light flex items-center justify-center shrink-0">
                          <Sparkles className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="font-semibold text-sand">
                            Cualquier barbero disponible
                          </p>
                          <p className="text-xs text-stone-400 mt-0.5">
                            Muestra la mayor cantidad de horarios libres
                          </p>
                        </div>
                      </div>
                      <span
                        className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 ${
                          barberId === "any"
                            ? "bg-brass border-brass text-obsidian"
                            : "border-espresso text-transparent"
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    </button>

                    {barbers.map((barber) => {
                      const selected = barberId === barber.id;
                      return (
                        <button
                          key={barber.id}
                          type="button"
                          onClick={() => handleSelectBarber(barber.id)}
                          className={`text-left rounded-xl p-4 border flex items-center justify-between gap-3 transition-[transform,border-color,background-color] duration-150 active:scale-[0.985] ${
                            selected
                              ? "bg-brass/12 border-brass"
                              : "bg-obsidian/70 border-espresso hover:border-brass/50"
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-11 h-11 rounded-full bg-espresso text-brass-light font-display font-bold text-sm flex items-center justify-center shrink-0">
                              {getInitials(barber.name)}
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-sand truncate">
                                {barber.name}
                              </p>
                              <p className="text-xs text-stone-400 truncate mt-0.5">
                                {barber.specialty}
                              </p>
                            </div>
                          </div>
                          <span
                            className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                              selected
                                ? "bg-brass border-brass text-obsidian"
                                : "border-espresso text-transparent"
                            }`}
                          >
                            <Check className="w-3 h-3" />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {step === 3 && (
                <section
                  key="step-3"
                  className="booking-panel-enter bg-charcoal border border-espresso rounded-2xl p-5 sm:p-6 space-y-6"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-xl font-semibold text-sand">
                        3. Elegí fecha y horario
                      </h2>
                      <p className="text-xs text-stone-400 mt-1">
                        Disponibilidad en tiempo real para{" "}
                        <span className="text-sand">
                          {selectedBarber?.name ?? "cualquier barbero"}
                        </span>
                        .
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="inline-flex items-center gap-1.5 text-xs text-stone-400 hover:text-sand px-2.5 py-1.5 rounded-lg border border-espresso"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" /> Volver
                    </button>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-stone-400 uppercase tracking-wider">
                        Fecha
                      </span>
                      <label className="inline-flex items-center gap-2 text-xs text-stone-400">
                        <Calendar className="w-3.5 h-3.5 text-brass" />
                        <input
                          type="date"
                          min={todayISO}
                          max={maxDateISO}
                          value={selectedDate}
                          onChange={(e) => {
                            if (e.target.value) handleSelectDate(e.target.value);
                          }}
                          className="bg-obsidian border border-espresso rounded-lg px-2.5 py-1 text-xs text-sand"
                        />
                      </label>
                    </div>

                    <div className="flex gap-2 overflow-x-auto pb-1 snap-x">
                      {upcomingDates.map((d) => {
                        const isSelected = d.iso === selectedDate;
                        return (
                          <button
                            key={d.iso}
                            type="button"
                            disabled={d.closed}
                            onClick={() => handleSelectDate(d.iso)}
                            className={`snap-start min-w-[68px] rounded-xl py-2.5 px-2 border text-center shrink-0 transition-[transform,border-color,background-color] duration-150 ${
                              d.closed
                                ? "bg-obsidian/30 border-espresso/40 text-stone-600 cursor-not-allowed"
                                : isSelected
                                  ? "bg-brass border-brass text-obsidian font-semibold active:scale-[0.97]"
                                  : "bg-obsidian/80 border-espresso text-sand hover:border-brass/50 active:scale-[0.97]"
                            }`}
                          >
                            <span className="block text-[10px] uppercase tracking-wider opacity-80">
                              {d.isToday ? "Hoy" : d.weekday}
                            </span>
                            <span className="block text-lg font-bold leading-tight mt-0.5">
                              {d.dayNum}
                            </span>
                            <span className="block text-[10px] opacity-75">
                              {d.closed ? "Cerrado" : d.month}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-stone-400 uppercase tracking-wider">
                        Horarios para el{" "}
                        <span className="text-sand capitalize">
                          {formatDateLongES(selectedDate)}
                        </span>
                      </span>
                      {loadingSlots && (
                        <Loader2 className="w-4 h-4 animate-spin text-brass" />
                      )}
                    </div>

                    {loadingSlots ? (
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                        {Array.from({ length: 8 }).map((_, idx) => (
                          <div
                            key={idx}
                            className="h-11 rounded-xl bg-obsidian/70 border border-espresso animate-pulse"
                          />
                        ))}
                      </div>
                    ) : dateClosed ? (
                      <div className="rounded-xl bg-obsidian/60 border border-espresso p-6 text-center space-y-3">
                        <p className="text-sm text-stone-300">
                          La barbería permanece cerrada en esta fecha.
                        </p>
                        <button
                          type="button"
                          onClick={handleJumpNextOpenDay}
                          className="px-4 py-2 rounded-lg bg-brass text-obsidian font-semibold text-xs"
                        >
                          Ver próximo día hábil
                        </button>
                      </div>
                    ) : !hasAnyAvailableSlot ? (
                      <div className="rounded-xl bg-obsidian/60 border border-espresso p-6 text-center space-y-3">
                        <p className="text-sm text-stone-300">
                          No quedan horarios libres para esta fecha.
                        </p>
                        <button
                          type="button"
                          onClick={handleJumpNextOpenDay}
                          className="px-4 py-2 rounded-lg bg-brass text-obsidian font-semibold text-xs"
                        >
                          Probar el día siguiente
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-5">
                        {morningSlots.length > 0 && (
                          <div className="space-y-2">
                            <p className="text-xs text-stone-400">Mañana</p>
                            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                              {morningSlots.map((slot) => {
                                const isSelected = selectedTime === slot.time;
                                return (
                                  <button
                                    key={slot.time}
                                    type="button"
                                    disabled={!slot.available}
                                    onClick={() => setSelectedTime(slot.time)}
                                    className={`h-11 rounded-xl font-mono text-sm border transition-[transform,border-color,background-color] duration-150 ${
                                      !slot.available
                                        ? "bg-obsidian/30 border-espresso/50 text-stone-600 line-through cursor-not-allowed"
                                        : isSelected
                                          ? "bg-brass border-brass text-obsidian font-bold active:scale-[0.97]"
                                          : "bg-obsidian border-espresso text-sand hover:border-brass/60 active:scale-[0.97]"
                                    }`}
                                  >
                                    {slot.time}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {afternoonSlots.length > 0 && (
                          <div className="space-y-2">
                            <p className="text-xs text-stone-400">Tarde</p>
                            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                              {afternoonSlots.map((slot) => {
                                const isSelected = selectedTime === slot.time;
                                return (
                                  <button
                                    key={slot.time}
                                    type="button"
                                    disabled={!slot.available}
                                    onClick={() => setSelectedTime(slot.time)}
                                    className={`h-11 rounded-xl font-mono text-sm border transition-[transform,border-color,background-color] duration-150 ${
                                      !slot.available
                                        ? "bg-obsidian/30 border-espresso/50 text-stone-600 line-through cursor-not-allowed"
                                        : isSelected
                                          ? "bg-brass border-brass text-obsidian font-bold active:scale-[0.97]"
                                          : "bg-obsidian border-espresso text-sand hover:border-brass/60 active:scale-[0.97]"
                                    }`}
                                  >
                                    {slot.time}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="pt-2 flex justify-end">
                    <button
                      type="button"
                      disabled={!selectedTime}
                      onClick={() => setStep(4)}
                      className="w-full sm:w-auto px-6 py-3 rounded-xl bg-brass hover:bg-brass-light disabled:opacity-40 disabled:cursor-not-allowed text-obsidian font-semibold text-sm transition-[transform,background-color] duration-150 active:scale-[0.98]"
                    >
                      Continuar con tus datos
                    </button>
                  </div>
                </section>
              )}

              {step === 4 && (
                <section
                  key="step-4"
                  className="booking-panel-enter bg-charcoal border border-espresso rounded-2xl p-5 sm:p-6 space-y-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-xl font-semibold text-sand">
                        4. Completá tus datos
                      </h2>
                      <p className="text-xs text-stone-400 mt-1">
                        Usamos tu WhatsApp únicamente para recordatorios de tu
                        turno.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStep(3)}
                      className="inline-flex items-center gap-1.5 text-xs text-stone-400 hover:text-sand px-2.5 py-1.5 rounded-lg border border-espresso"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" /> Cambiar horario
                    </button>
                  </div>

                  {estimatedDeposit > 0 && (
                    <div className="rounded-xl bg-sky-500/10 border border-sky-500/30 p-3.5 text-xs text-sky-200 flex items-center justify-between gap-3">
                      <span>
                        Seña requerida para reservar{" "}
                        {mercadoPagoReady
                          ? "(se abona con Mercado Pago al confirmar)"
                          : "(a coordinar con la barbería)"}
                      </span>
                      <span className="font-mono font-bold text-sm shrink-0">
                        {formatARS(estimatedDeposit)}
                      </span>
                    </div>
                  )}

                  <form onSubmit={handleConfirmBooking} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <label className="block space-y-1.5">
                        <span className="text-xs font-medium text-stone-300">
                          Nombre y apellido *
                        </span>
                        <input
                          type="text"
                          required
                          autoComplete="name"
                          placeholder="Ej: Martín González"
                          value={clientName}
                          onChange={(e) => setClientName(e.target.value)}
                          className="w-full bg-obsidian border border-espresso focus:border-brass focus:outline-none rounded-xl px-3.5 py-3 text-base sm:text-sm text-sand placeholder:text-stone-500"
                        />
                      </label>

                      <label className="block space-y-1.5">
                        <span className="text-xs font-medium text-stone-300">
                          WhatsApp *
                        </span>
                        <input
                          type="tel"
                          required
                          inputMode="tel"
                          autoComplete="tel"
                          placeholder="Ej: 3794 112233"
                          value={clientPhone}
                          onChange={(e) => setClientPhone(e.target.value)}
                          className="w-full bg-obsidian border border-espresso focus:border-brass focus:outline-none rounded-xl px-3.5 py-3 text-base sm:text-sm text-sand placeholder:text-stone-500"
                        />
                      </label>
                    </div>

                    <div className="space-y-2">
                      <span className="text-xs font-medium text-stone-300 inline-flex items-center gap-1.5">
                        <CreditCard className="w-3.5 h-3.5 text-brass" />
                        ¿Cómo preferís abonar el saldo en el local?
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {PAYMENT_OPTIONS.map((opt) => {
                          const active = paymentMethod === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => setPaymentMethod(opt.value)}
                              className={`py-2.5 px-3 rounded-xl text-xs font-medium border transition-[transform,border-color,background-color] duration-150 active:scale-[0.97] ${
                                active
                                  ? "bg-brass/15 border-brass text-brass-light"
                                  : "bg-obsidian border-espresso text-stone-300 hover:border-stone-600"
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <label className="block space-y-1.5">
                      <span className="text-xs font-medium text-stone-300">
                        Notas o preferencias de corte (opcional)
                      </span>
                      <textarea
                        rows={2}
                        maxLength={300}
                        placeholder="Ej: Fade medio en 0.5, barba prolija con navaja..."
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        className="w-full bg-obsidian border border-espresso focus:border-brass focus:outline-none rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-sand placeholder:text-stone-500 resize-none"
                      />
                    </label>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-xl bg-brass hover:bg-brass-light disabled:opacity-60 text-obsidian font-semibold text-sm transition-[transform,background-color] duration-150 active:scale-[0.98]"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Confirmando reserva...
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          Confirmar Reserva
                        </>
                      )}
                    </button>
                  </form>
                </section>
              )}
            </div>

            <aside className="lg:col-span-4 lg:sticky lg:top-24">
              <div className="bg-charcoal border border-espresso rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-espresso">
                  <h3 className="font-display text-lg font-semibold text-sand">
                    Tu Reserva
                  </h3>
                  {selectedService && (
                    <span className="text-xs text-stone-400">
                      {selectedService.durationMinutes} min
                    </span>
                  )}
                </div>

                <div className="space-y-3.5 text-sm">
                  <div className="flex items-start gap-3">
                    <Scissors className="w-4 h-4 text-brass mt-0.5 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-stone-400">Servicio</p>
                      <p className="font-medium text-sand truncate">
                        {selectedService?.name ?? "Sin seleccionar"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <UserCheck className="w-4 h-4 text-brass mt-0.5 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-stone-400">Barbero</p>
                      <p className="font-medium text-sand truncate">
                        {step >= 2 || selectedService
                          ? (selectedBarber?.name ??
                            "Cualquier barbero disponible")
                          : "Sin seleccionar"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Calendar className="w-4 h-4 text-brass mt-0.5 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-stone-400">Fecha y hora</p>
                      <p className="font-medium text-sand capitalize">
                        {selectedTime
                          ? `${formatDateLongES(selectedDate)} • ${selectedTime} hs`
                          : "Sin seleccionar"}
                      </p>
                    </div>
                  </div>

                  {clientName.trim() && (
                    <div className="flex items-start gap-3">
                      <User className="w-4 h-4 text-brass mt-0.5 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-stone-400">Cliente</p>
                        <p className="font-medium text-sand truncate">
                          {clientName.trim()}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-espresso space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs uppercase tracking-wider text-stone-400">
                      Total
                    </span>
                    <span className="text-xl font-bold text-brass">
                      {selectedService
                        ? formatARS(selectedService.priceArs)
                        : "$ 0"}
                    </span>
                  </div>
                  {estimatedDeposit > 0 && (
                    <div className="flex items-center justify-between text-xs text-sky-300">
                      <span>Seña online</span>
                      <span className="font-mono font-semibold">
                        {formatARS(estimatedDeposit)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
