"use client";

import { useMemo, useState } from "react";
import { Download, Plus } from "lucide-react";
import { toast } from "sonner";
import { useBarberStore } from "@/store/useBarberStore";
import { cashMovementSchema, PaymentMethod } from "@/lib/validations";
import { formatARS, getTodayISO } from "@/lib/utils";

type RangePreset = "today" | "7d" | "month" | "all" | "custom";

function toLocalDateStr(isoTimestamp: string): string {
  const dt = new Date(isoTimestamp);
  if (Number.isNaN(dt.getTime())) return "";
  const offset = dt.getTimezoneOffset();
  const local = new Date(dt.getTime() - offset * 60 * 1000);
  return local.toISOString().split("T")[0];
}

function shiftDaysISO(baseISO: string, delta: number): string {
  const [y, m, d] = baseISO.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta, 12, 0, 0));
  return dt.toISOString().split("T")[0];
}

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  efectivo: "Efectivo",
  mercado_pago: "Mercado Pago",
  transferencia: "Transferencia",
  tarjeta: "Tarjeta",
};

const CATEGORY_LABELS: Record<string, string> = {
  turno: "Turno",
  sena: "Seña",
  producto: "Producto",
  comision: "Comisión",
  general: "General",
};

export default function CajaPage() {
  const { cashMovements, addCashMovement } = useBarberStore();
  const today = getTodayISO();

  const [preset, setPreset] = useState<RangePreset>("month");
  const [fromDate, setFromDate] = useState(() => `${today.slice(0, 7)}-01`);
  const [toDate, setToDate] = useState(today);

  const [type, setType] = useState<"ingreso" | "egreso">("ingreso");
  const [amountArs, setAmountArs] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("efectivo");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const effectiveRange = useMemo(() => {
    if (preset === "today") return { from: today, to: today };
    if (preset === "7d") return { from: shiftDaysISO(today, -6), to: today };
    if (preset === "month") return { from: `${today.slice(0, 7)}-01`, to: today };
    if (preset === "custom") return { from: fromDate, to: toDate };
    return { from: "", to: "" };
  }, [preset, today, fromDate, toDate]);

  const filteredMovements = useMemo(() => {
    return cashMovements.filter((m) => {
      if (!effectiveRange.from && !effectiveRange.to) return true;
      const d = toLocalDateStr(m.createdAt);
      if (effectiveRange.from && d < effectiveRange.from) return false;
      if (effectiveRange.to && d > effectiveRange.to) return false;
      return true;
    });
  }, [cashMovements, effectiveRange]);

  const ingresos = useMemo(
    () =>
      filteredMovements
        .filter((m) => m.type === "ingreso")
        .reduce((acc, m) => acc + m.amountArs, 0),
    [filteredMovements]
  );

  const egresos = useMemo(
    () =>
      filteredMovements
        .filter((m) => m.type === "egreso")
        .reduce((acc, m) => acc + m.amountArs, 0),
    [filteredMovements]
  );

  const byMethod = useMemo(() => {
    const totals: Record<PaymentMethod, { in: number; out: number }> = {
      efectivo: { in: 0, out: 0 },
      mercado_pago: { in: 0, out: 0 },
      transferencia: { in: 0, out: 0 },
      tarjeta: { in: 0, out: 0 },
    };
    for (const m of filteredMovements) {
      const bucket = totals[m.paymentMethod as PaymentMethod];
      if (!bucket) continue;
      if (m.type === "ingreso") bucket.in += m.amountArs;
      else bucket.out += m.amountArs;
    }
    return totals;
  }, [filteredMovements]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = cashMovementSchema.safeParse({
      type,
      category: "general",
      amountArs,
      paymentMethod,
      description,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Datos inválidos");
      return;
    }

    setIsSubmitting(true);
    const result = await addCashMovement(parsed.data);
    setIsSubmitting(false);

    if (!result.ok) {
      toast.error(result.error ?? "No se pudo registrar el movimiento");
      return;
    }

    setAmountArs("");
    setDescription("");
    toast.success("Movimiento registrado en caja");
  };

  const handleExportCSV = () => {
    const headers = [
      "Fecha y Hora",
      "Tipo",
      "Categoría",
      "Medio de Pago",
      "Descripción",
      "Monto (ARS)",
    ];
    const rows = filteredMovements.map((m) => [
      new Date(m.createdAt).toLocaleString("es-AR"),
      m.type,
      CATEGORY_LABELS[m.category] ?? m.category,
      PAYMENT_LABELS[m.paymentMethod as PaymentMethod] ?? m.paymentMethod,
      `"${m.description.replace(/"/g, '""')}"`,
      m.type === "ingreso" ? String(m.amountArs) : `-${m.amountArs}`,
    ]);
    const csv =
      "\uFEFF" + [headers.join(";"), ...rows.map((r) => r.join(";"))].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `caja-barber-club-${today}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success("CSV descargado para Excel");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-sand">Caja Diaria</h1>
          <p className="text-sm text-stone-400 mt-1">
            Cierre por medio de pago, filtro por fechas y exportación a Excel.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCSV}
          disabled={filteredMovements.length === 0}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-charcoal border border-espresso hover:border-brass/50 disabled:opacity-50 text-sand text-xs font-semibold transition-colors"
        >
          <Download className="w-4 h-4 text-brass" />
          Exportar CSV / Excel
        </button>
      </div>

      {/* Filtros de período */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ["today", "Hoy"],
            ["7d", "Últimos 7 días"],
            ["month", "Este mes"],
            ["all", "Todo"],
            ["custom", "Personalizado"],
          ] as [RangePreset, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setPreset(id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              preset === id
                ? "bg-brass text-obsidian border-brass font-semibold"
                : "bg-charcoal border-espresso text-stone-300 hover:text-sand"
            }`}
          >
            {label}
          </button>
        ))}

        {preset === "custom" && (
          <div className="flex items-center gap-2 ml-1">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="bg-charcoal border border-espresso rounded-lg px-2.5 py-1.5 text-xs text-sand"
            />
            <span className="text-xs text-stone-400">a</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="bg-charcoal border border-espresso rounded-lg px-2.5 py-1.5 text-xs text-sand"
            />
          </div>
        )}
      </div>

      {/* Totales generales */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-charcoal border border-espresso rounded-xl p-4">
          <p className="text-xs text-stone-400">Ingresos</p>
          <p className="text-xl font-bold text-emerald-400 mt-1">
            {formatARS(ingresos)}
          </p>
        </div>
        <div className="bg-charcoal border border-espresso rounded-xl p-4">
          <p className="text-xs text-stone-400">Egresos</p>
          <p className="text-xl font-bold text-red-400 mt-1">
            {formatARS(egresos)}
          </p>
        </div>
        <div className="bg-charcoal border border-espresso rounded-xl p-4">
          <p className="text-xs text-stone-400">Saldo Neto</p>
          <p className="text-xl font-bold text-brass mt-1">
            {formatARS(ingresos - egresos)}
          </p>
        </div>
      </div>

      {/* Desglose por medio de pago */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((method) => {
          const net = byMethod[method].in - byMethod[method].out;
          return (
            <div
              key={method}
              className="bg-charcoal/80 border border-espresso rounded-xl p-3.5"
            >
              <p className="text-xs text-stone-400">{PAYMENT_LABELS[method]}</p>
              <p className="text-lg font-bold text-sand mt-1">
                {formatARS(net)}
              </p>
              <p className="text-[11px] text-stone-500 mt-0.5">
                +{formatARS(byMethod[method].in)} / -
                {formatARS(byMethod[method].out)}
              </p>
            </div>
          );
        })}
      </div>

      {/* Registro manual */}
      <form
        onSubmit={handleSubmit}
        className="bg-charcoal border border-espresso rounded-xl p-4 grid grid-cols-1 md:grid-cols-5 gap-3"
      >
        <select
          value={type}
          onChange={(e) => setType(e.target.value as "ingreso" | "egreso")}
          className="bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
        >
          <option value="ingreso">Ingreso</option>
          <option value="egreso">Egreso</option>
        </select>

        <input
          type="number"
          placeholder="Monto en ARS"
          value={amountArs}
          onChange={(e) => setAmountArs(e.target.value)}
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

        <input
          placeholder="Descripción (ej: Venta pomada, insumos...)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
        />

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-brass hover:bg-brass-light disabled:opacity-60 text-obsidian font-semibold text-sm py-2"
        >
          <Plus className="w-4 h-4" />{" "}
          {isSubmitting ? "Guardando..." : "Registrar"}
        </button>
      </form>

      {/* Lista de movimientos */}
      <div className="bg-charcoal border border-espresso rounded-xl divide-y divide-espresso">
        {filteredMovements.length === 0 ? (
          <p className="p-6 text-sm text-stone-400">
            No hay movimientos en el período seleccionado.
          </p>
        ) : (
          filteredMovements.map((m) => (
            <div
              key={m.id}
              className="p-4 flex items-center justify-between gap-4"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-medium text-sand">
                    {m.description}
                  </p>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-obsidian border border-espresso text-stone-400">
                    {CATEGORY_LABELS[m.category] ?? m.category}
                  </span>
                </div>
                <p className="text-xs text-stone-400 capitalize mt-0.5">
                  {m.paymentMethod.replace("_", " ")} •{" "}
                  {new Date(m.createdAt).toLocaleString("es-AR")}
                </p>
              </div>
              <span
                className={`font-semibold text-sm shrink-0 ${
                  m.type === "ingreso" ? "text-emerald-400" : "text-red-400"
                }`}
              >
                {m.type === "ingreso" ? "+" : "-"} {formatARS(m.amountArs)}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
