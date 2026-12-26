"use client";

import { useEffect, useState } from "react";
import {
  CalendarOff,
  Clock,
  CreditCard,
  KeyRound,
  Plus,
  Save,
  Shield,
  Trash2,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import type { WeeklyScheduleDay } from "@/db/schema";
import { useBarberStore } from "@/store/useBarberStore";
import { StaffRole } from "@/lib/validations";
import { getTodayISO } from "@/lib/utils";

const DAY_NAMES = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];

export default function ConfiguracionPage() {
  const {
    settings,
    blocks,
    barbers,
    staffList,
    currentStaff,
    mercadoPagoReady,
    updateSettings,
    addBlock,
    deleteBlock,
    addStaffMember,
    updateStaffMember,
    deleteStaffMember,
  } = useBarberStore();

  const isAdmin = !currentStaff || currentStaff.role === "admin";

  const [shopName, setShopName] = useState(settings.shopName);
  const [shopPhone, setShopPhone] = useState(settings.shopPhone);
  const [shopAddress, setShopAddress] = useState(settings.shopAddress);
  const [slotIntervalMinutes, setSlotIntervalMinutes] = useState(
    settings.slotIntervalMinutes
  );
  const [minLeadMinutesToday, setMinLeadMinutesToday] = useState(
    settings.minLeadMinutesToday
  );
  const [maxAdvanceDays, setMaxAdvanceDays] = useState(settings.maxAdvanceDays);
  const [cancellationHoursBefore, setCancellationHoursBefore] = useState(
    settings.cancellationHoursBefore
  );
  const [depositEnabled, setDepositEnabled] = useState(settings.depositEnabled);
  const [depositType, setDepositType] = useState<"percentage" | "fixed">(
    settings.depositType
  );
  const [depositValue, setDepositValue] = useState(String(settings.depositValue));
  const [weeklySchedule, setWeeklySchedule] = useState<WeeklyScheduleDay[]>(
    settings.weeklySchedule
  );
  const [savingSettings, setSavingSettings] = useState(false);

  // Nuevo bloqueo / franco
  const [blockBarberId, setBlockBarberId] = useState<string>(
    !isAdmin && currentStaff?.barberId ? currentStaff.barberId : "all"
  );
  const [blockDate, setBlockDate] = useState(getTodayISO());
  const [blockFullDay, setBlockFullDay] = useState(true);
  const [blockStart, setBlockStart] = useState("13:00");
  const [blockEnd, setBlockEnd] = useState("15:00");
  const [blockReason, setBlockReason] = useState("Franco / Feriado");
  const [addingBlock, setAddingBlock] = useState(false);

  // Nuevo miembro de staff
  const [staffUsername, setStaffUsername] = useState("");
  const [staffPassword, setStaffPassword] = useState("");
  const [staffName, setStaffName] = useState("");
  const [staffRole, setStaffRole] = useState<StaffRole>("barber");
  const [staffBarberId, setStaffBarberId] = useState<string>("");
  const [addingStaff, setAddingStaff] = useState(false);

  useEffect(() => {
    setShopName(settings.shopName);
    setShopPhone(settings.shopPhone);
    setShopAddress(settings.shopAddress);
    setSlotIntervalMinutes(settings.slotIntervalMinutes);
    setMinLeadMinutesToday(settings.minLeadMinutesToday);
    setMaxAdvanceDays(settings.maxAdvanceDays);
    setCancellationHoursBefore(settings.cancellationHoursBefore);
    setDepositEnabled(settings.depositEnabled);
    setDepositType(settings.depositType);
    setDepositValue(String(settings.depositValue));
    setWeeklySchedule(settings.weeklySchedule);
  }, [settings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    const res = await updateSettings({
      shopName,
      shopPhone,
      shopAddress,
      slotIntervalMinutes,
      minLeadMinutesToday,
      maxAdvanceDays,
      cancellationHoursBefore,
      depositEnabled,
      depositType,
      depositValue: Number(depositValue) || 0,
      weeklySchedule,
    });
    setSavingSettings(false);
    if (!res.ok) {
      toast.error(res.error ?? "No se pudo guardar la configuración");
      return;
    }
    toast.success("Configuración guardada y aplicada al portal /reservar");
  };

  const applySplitShiftPreset = () => {
    setWeeklySchedule((prev) =>
      prev.map((d) =>
        d.day === 0
          ? { day: 0, open: false, blocks: [] }
          : {
              day: d.day,
              open: true,
              blocks: [
                { start: "09:00", end: "13:00" },
                { start: "16:00", end: "20:00" },
              ],
            }
      )
    );
    toast.info("Preset de horario cortado aplicado — tocá Guardar cambios");
  };

  const updateDaySchedule = (
    dayIndex: number,
    updater: (d: WeeklyScheduleDay) => WeeklyScheduleDay
  ) => {
    setWeeklySchedule((prev) =>
      prev.map((d) => (d.day === dayIndex ? updater(d) : d))
    );
  };

  const handleAddBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingBlock(true);
    const res = await addBlock({
      barberId: blockBarberId === "all" ? null : blockBarberId,
      blockDate,
      startTime: blockFullDay ? null : blockStart,
      endTime: blockFullDay ? null : blockEnd,
      reason: blockReason.trim() || "Bloqueado",
    });
    setAddingBlock(false);
    if (!res.ok) {
      toast.error(res.error ?? "No se pudo crear el bloqueo");
      return;
    }
    toast.success("Bloqueo guardado");
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingStaff(true);
    const res = await addStaffMember({
      username: staffUsername,
      password: staffPassword,
      fullName: staffName,
      role: staffRole,
      barberId: staffBarberId || null,
    });
    setAddingStaff(false);
    if (!res.ok) {
      toast.error(res.error ?? "No se pudo crear el usuario");
      return;
    }
    setStaffUsername("");
    setStaffPassword("");
    setStaffName("");
    setStaffBarberId("");
    toast.success("Usuario creado. Ya puede ingresar en /login.");
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-sand">Configuración</h1>
        <p className="text-sm text-stone-400 mt-1">
          Horarios (continuos o cortados), bloqueos/francos, señas de Mercado
          Pago y accesos del equipo.
        </p>
      </div>

      {isAdmin && (
        <form onSubmit={handleSaveSettings} className="space-y-6">
          {/* Datos generales + reglas */}
          <section className="bg-charcoal border border-espresso rounded-2xl p-5 sm:p-6 space-y-4">
            <h2 className="text-lg font-semibold text-sand">
              Datos de la Barbería y Reglas de Reserva
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className="block space-y-1">
                <span className="text-xs text-stone-400">Nombre comercial</span>
                <input
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  className="w-full bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-stone-400">
                  WhatsApp principal del local
                </span>
                <input
                  placeholder="5493794..."
                  value={shopPhone}
                  onChange={(e) => setShopPhone(e.target.value)}
                  className="w-full bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-stone-400">Dirección</span>
                <input
                  placeholder="Ej: Av. Junín 1234, Corrientes"
                  value={shopAddress}
                  onChange={(e) => setShopAddress(e.target.value)}
                  className="w-full bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-2">
              <label className="block space-y-1">
                <span className="text-xs text-stone-400">
                  Intervalo de turnos
                </span>
                <select
                  value={slotIntervalMinutes}
                  onChange={(e) =>
                    setSlotIntervalMinutes(Number(e.target.value))
                  }
                  className="w-full bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
                >
                  <option value={15}>Cada 15 min</option>
                  <option value={20}>Cada 20 min</option>
                  <option value={30}>Cada 30 min</option>
                  <option value={45}>Cada 45 min</option>
                  <option value={60}>Cada 60 min</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-stone-400">
                  Anticipación mín. hoy (min)
                </span>
                <input
                  type="number"
                  min={0}
                  max={240}
                  value={minLeadMinutesToday}
                  onChange={(e) =>
                    setMinLeadMinutesToday(Number(e.target.value))
                  }
                  className="w-full bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-stone-400">
                  Días máximos a futuro
                </span>
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={maxAdvanceDays}
                  onChange={(e) => setMaxAdvanceDays(Number(e.target.value))}
                  className="w-full bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-stone-400">
                  Límite cancelación (hs antes)
                </span>
                <input
                  type="number"
                  min={0}
                  max={72}
                  value={cancellationHoursBefore}
                  onChange={(e) =>
                    setCancellationHoursBefore(Number(e.target.value))
                  }
                  className="w-full bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
                />
              </label>
            </div>
          </section>

          {/* Horarios semanales (soporta turno cortado) */}
          <section className="bg-charcoal border border-espresso rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-brass" />
                <div>
                  <h2 className="text-lg font-semibold text-sand">
                    Horarios Semanales (Horario Corrido o Cortado)
                  </h2>
                  <p className="text-xs text-stone-400">
                    Definí 1 o 2 franjas por día (por ej. 09:00–13:00 y
                    16:00–20:00).
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={applySplitShiftPreset}
                className="px-3 py-1.5 rounded-lg bg-obsidian border border-espresso hover:border-brass/50 text-xs text-brass-light font-medium"
              >
                Aplicar horario cortado (09–13 y 16–20)
              </button>
            </div>

            <div className="space-y-2.5">
              {weeklySchedule.map((dayItem) => (
                <div
                  key={dayItem.day}
                  className="rounded-xl bg-obsidian/70 border border-espresso p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-[140px]">
                    <input
                      type="checkbox"
                      checked={dayItem.open}
                      onChange={(e) =>
                        updateDaySchedule(dayItem.day, (d) => ({
                          ...d,
                          open: e.target.checked,
                          blocks:
                            e.target.checked && d.blocks.length === 0
                              ? [{ start: "09:00", end: "20:00" }]
                              : d.blocks,
                        }))
                      }
                      className="accent-[#c8963e] w-4 h-4"
                    />
                    <span
                      className={`text-sm font-medium ${
                        dayItem.open ? "text-sand" : "text-stone-500"
                      }`}
                    >
                      {DAY_NAMES[dayItem.day]}
                    </span>
                  </div>

                  {!dayItem.open ? (
                    <span className="text-xs text-stone-500">Cerrado</span>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2.5 flex-1 justify-end">
                      {dayItem.blocks.map((blk, idx) => (
                        <div
                          key={idx}
                          className="inline-flex items-center gap-1.5 bg-charcoal border border-espresso rounded-lg px-2 py-1"
                        >
                          <input
                            type="time"
                            value={blk.start}
                            onChange={(e) =>
                              updateDaySchedule(dayItem.day, (d) => ({
                                ...d,
                                blocks: d.blocks.map((b, i) =>
                                  i === idx ? { ...b, start: e.target.value } : b
                                ),
                              }))
                            }
                            className="bg-transparent text-xs text-sand font-mono"
                          />
                          <span className="text-stone-500 text-xs">a</span>
                          <input
                            type="time"
                            value={blk.end}
                            onChange={(e) =>
                              updateDaySchedule(dayItem.day, (d) => ({
                                ...d,
                                blocks: d.blocks.map((b, i) =>
                                  i === idx ? { ...b, end: e.target.value } : b
                                ),
                              }))
                            }
                            className="bg-transparent text-xs text-sand font-mono"
                          />
                          {dayItem.blocks.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                updateDaySchedule(dayItem.day, (d) => ({
                                  ...d,
                                  blocks: d.blocks.filter((_, i) => i !== idx),
                                }))
                              }
                              className="text-stone-500 hover:text-red-400 pl-1"
                              title="Quitar franja"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}

                      {dayItem.blocks.length < 2 && (
                        <button
                          type="button"
                          onClick={() =>
                            updateDaySchedule(dayItem.day, (d) => ({
                              ...d,
                              blocks: [
                                ...d.blocks,
                                { start: "16:00", end: "20:00" },
                              ],
                            }))
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-espresso hover:bg-stone-800 text-xs text-brass-light"
                        >
                          <Plus className="w-3 h-3" /> 2da franja
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Señas con Mercado Pago */}
          <section className="bg-charcoal border border-espresso rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-sky-400" />
                <div>
                  <h2 className="text-lg font-semibold text-sand">
                    Seña Online con Mercado Pago
                  </h2>
                  <p className="text-xs text-stone-400">
                    Reducí ausencias cobrando una seña al reservar en `/reservar`.
                  </p>
                </div>
              </div>
              <span
                className={`text-xs px-2.5 py-1 rounded-full font-medium ${
                  mercadoPagoReady
                    ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                    : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                }`}
              >
                {mercadoPagoReady
                  ? "MERCADOPAGO_ACCESS_TOKEN activo"
                  : "Falta MERCADOPAGO_ACCESS_TOKEN en .env.local"}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
              <label className="flex items-center gap-3 bg-obsidian border border-espresso rounded-xl px-4 py-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={depositEnabled}
                  onChange={(e) => setDepositEnabled(e.target.checked)}
                  className="accent-[#c8963e] w-4 h-4"
                />
                <span className="text-sm text-sand font-medium">
                  Solicitar seña online
                </span>
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-stone-400">Tipo de seña</span>
                <select
                  value={depositType}
                  onChange={(e) =>
                    setDepositType(e.target.value as "percentage" | "fixed")
                  }
                  className="w-full bg-obsidian border border-espresso rounded-lg px-3 py-2.5 text-sm text-sand"
                >
                  <option value="percentage">Porcentaje del servicio (%)</option>
                  <option value="fixed">Monto fijo (ARS)</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-stone-400">
                  {depositType === "percentage" ? "Porcentaje (%)" : "Monto (ARS)"}
                </span>
                <input
                  type="number"
                  min={0}
                  max={depositType === "percentage" ? 100 : 1000000}
                  value={depositValue}
                  onChange={(e) => setDepositValue(e.target.value)}
                  className="w-full bg-obsidian border border-espresso rounded-lg px-3 py-2.5 text-sm text-sand"
                />
              </label>
            </div>
          </section>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingSettings}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-brass hover:bg-brass-light disabled:opacity-60 text-obsidian font-semibold text-sm"
            >
              <Save className="w-4 h-4" />
              {savingSettings ? "Guardando..." : "Guardar configuración"}
            </button>
          </div>
        </form>
      )}

      {/* Bloqueos, Francos y Feriados */}
      <section className="bg-charcoal border border-espresso rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <CalendarOff className="w-5 h-5 text-brass" />
          <div>
            <h2 className="text-lg font-semibold text-sand">
              Bloqueos, Francos y Feriados
            </h2>
            <p className="text-xs text-stone-400">
              Los días u horarios bloqueados desaparecen automáticamente de
              `/reservar`.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleAddBlock}
          className="grid grid-cols-1 md:grid-cols-6 gap-3 items-end bg-obsidian/60 border border-espresso rounded-xl p-4"
        >
          <label className="block space-y-1">
            <span className="text-xs text-stone-400">Aplica a</span>
            <select
              value={blockBarberId}
              onChange={(e) => setBlockBarberId(e.target.value)}
              disabled={!isAdmin}
              className="w-full bg-charcoal border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
            >
              {isAdmin && (
                <option value="all">Toda la barbería (Feriado)</option>
              )}
              {barbers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-xs text-stone-400">Fecha</span>
            <input
              type="date"
              required
              value={blockDate}
              onChange={(e) => setBlockDate(e.target.value)}
              className="w-full bg-charcoal border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
            />
          </label>

          <label className="flex items-center gap-2 py-2.5 text-xs text-sand cursor-pointer">
            <input
              type="checkbox"
              checked={blockFullDay}
              onChange={(e) => setBlockFullDay(e.target.checked)}
              className="accent-[#c8963e] w-4 h-4"
            />
            Día completo
          </label>

          {!blockFullDay ? (
            <div className="grid grid-cols-2 gap-2">
              <input
                type="time"
                value={blockStart}
                onChange={(e) => setBlockStart(e.target.value)}
                className="bg-charcoal border border-espresso rounded-lg px-2 py-2 text-xs text-sand"
              />
              <input
                type="time"
                value={blockEnd}
                onChange={(e) => setBlockEnd(e.target.value)}
                className="bg-charcoal border border-espresso rounded-lg px-2 py-2 text-xs text-sand"
              />
            </div>
          ) : (
            <div className="text-xs text-stone-500 py-2.5">00:00 a 23:59</div>
          )}

          <input
            placeholder="Motivo (ej: Feriado, Almuerzo)"
            value={blockReason}
            onChange={(e) => setBlockReason(e.target.value)}
            className="bg-charcoal border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
          />

          <button
            type="submit"
            disabled={addingBlock}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-brass hover:bg-brass-light text-obsidian font-semibold text-sm py-2"
          >
            <Plus className="w-4 h-4" />
            {addingBlock ? "Agregando..." : "Bloquear"}
          </button>
        </form>

        {blocks.length === 0 ? (
          <p className="text-sm text-stone-400">
            No hay bloqueos ni feriados cargados.
          </p>
        ) : (
          <div className="divide-y divide-espresso rounded-xl border border-espresso overflow-hidden">
            {blocks.map((blk) => {
              const barber = barbers.find((b) => b.id === blk.barberId);
              return (
                <div
                  key={blk.id}
                  className="p-3.5 bg-obsidian/50 flex items-center justify-between gap-3 text-sm"
                >
                  <div>
                    <p className="font-medium text-sand">
                      {blk.blockDate}{" "}
                      <span className="font-mono text-xs text-brass-light ml-1">
                        {blk.startTime && blk.endTime
                          ? `${blk.startTime}–${blk.endTime}`
                          : "Día completo"}
                      </span>
                    </p>
                    <p className="text-xs text-stone-400">
                      {barber ? barber.name : "Toda la barbería"} • {blk.reason}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await deleteBlock(blk.id);
                      if (!res.ok) toast.error(res.error);
                      else toast.success("Bloqueo eliminado");
                    }}
                    className="p-1.5 rounded-lg bg-charcoal border border-espresso text-stone-400 hover:text-red-400"
                    title="Quitar bloqueo"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Equipo y accesos (solo admin) */}
      {isAdmin && (
        <section className="bg-charcoal border border-espresso rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-brass" />
            <div>
              <h2 className="text-lg font-semibold text-sand">
                Equipo y Accesos al Panel (Usuario y Contraseña)
              </h2>
              <p className="text-xs text-stone-400">
                Dueño / Admin tiene acceso total. El rol Barbero solo ve Agenda
                y Clientes (si lo vinculás a un barbero, ve únicamente sus
                turnos).
              </p>
            </div>
          </div>

          <form
            onSubmit={handleAddStaff}
            className="grid grid-cols-1 md:grid-cols-6 gap-3 bg-obsidian/60 border border-espresso rounded-xl p-4"
          >
            <input
              type="text"
              required
              autoCapitalize="none"
              autoCorrect="off"
              placeholder="Usuario (ej: lucas)"
              value={staffUsername}
              onChange={(e) => setStaffUsername(e.target.value)}
              className="bg-charcoal border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
            />
            <input
              type="password"
              required
              minLength={4}
              placeholder="Contraseña (mín. 4)"
              value={staffPassword}
              onChange={(e) => setStaffPassword(e.target.value)}
              className="bg-charcoal border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
            />
            <input
              required
              placeholder="Nombre completo"
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              className="bg-charcoal border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
            />
            <select
              value={staffRole}
              onChange={(e) => setStaffRole(e.target.value as StaffRole)}
              className="bg-charcoal border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
            >
              <option value="barber">Barbero</option>
              <option value="admin">Dueño / Admin</option>
            </select>
            <select
              value={staffBarberId}
              onChange={(e) => setStaffBarberId(e.target.value)}
              className="bg-charcoal border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
            >
              <option value="">Sin vincular a barbero</option>
              {barbers.map((b) => (
                <option key={b.id} value={b.id}>
                  Vincular: {b.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={addingStaff}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-brass hover:bg-brass-light text-obsidian font-semibold text-sm py-2"
            >
              <UserPlus className="w-4 h-4" />
              {addingStaff ? "Creando..." : "Crear"}
            </button>
          </form>

          {staffList.length > 0 && (
            <div className="divide-y divide-espresso rounded-xl border border-espresso overflow-hidden">
              {staffList.map((member) => (
                <div
                  key={member.id}
                  className="p-3.5 bg-obsidian/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"
                >
                  <div>
                    <p className="font-medium text-sand">{member.fullName}</p>
                    <p className="text-xs text-stone-400 font-mono">
                      @{member.username}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <select
                      value={member.role}
                      onChange={async (e) => {
                        const res = await updateStaffMember(member.id, {
                          role: e.target.value as StaffRole,
                        });
                        if (!res.ok) toast.error(res.error);
                        else toast.success("Rol actualizado");
                      }}
                      className="bg-charcoal border border-espresso rounded-lg px-2.5 py-1 text-xs text-sand"
                    >
                      <option value="admin">Admin</option>
                      <option value="barber">Barbero</option>
                    </select>
                    <select
                      value={member.barberId ?? ""}
                      onChange={async (e) => {
                        const res = await updateStaffMember(member.id, {
                          barberId: e.target.value || null,
                        });
                        if (!res.ok) toast.error(res.error);
                        else toast.success("Barbero vinculado actualizado");
                      }}
                      className="bg-charcoal border border-espresso rounded-lg px-2.5 py-1 text-xs text-sand"
                    >
                      <option value="">Sin barbero</option>
                      {barbers.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={async () => {
                        const nextPass = window.prompt(
                          `Nueva contraseña para @${member.username} (mínimo 4 caracteres):`
                        );
                        if (!nextPass) return;
                        if (nextPass.length < 4) {
                          toast.error("Mínimo 4 caracteres");
                          return;
                        }
                        const res = await updateStaffMember(member.id, {
                          password: nextPass,
                        });
                        if (!res.ok) toast.error(res.error);
                        else toast.success(`Contraseña de @${member.username} actualizada`);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-charcoal border border-espresso text-stone-300 hover:text-brass-light text-xs"
                      title="Cambiar contraseña"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      Clave
                    </button>
                    {currentStaff?.id !== member.id && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (!window.confirm(`¿Quitar acceso a @${member.username}?`))
                            return;
                          const res = await deleteStaffMember(member.id);
                          if (!res.ok) toast.error(res.error);
                          else toast.success("Acceso revocado");
                        }}
                        className="p-1.5 rounded-lg bg-charcoal border border-espresso text-stone-400 hover:text-red-400"
                        title="Revocar acceso"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
