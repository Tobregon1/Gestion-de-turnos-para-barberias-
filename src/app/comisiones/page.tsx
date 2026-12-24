"use client";

import { useMemo, useState } from "react";
import { Banknote, Percent, X } from "lucide-react";
import { toast } from "sonner";
import { useBarberStore } from "@/store/useBarberStore";
import { PaymentMethod } from "@/lib/validations";
import { formatARS, getTodayISO } from "@/lib/utils";

type PeriodMode = "today" | "week" | "month" | "custom";

function shiftDaysISO(baseISO: string, delta: number): string {
  const [y, m, d] = baseISO.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta, 12, 0, 0));
  return dt.toISOString().split("T")[0];
}

function toLocalDateStr(isoTimestamp: string): string {
  const dt = new Date(isoTimestamp);
  if (Number.isNaN(dt.getTime())) return "";
  const offset = dt.getTimezoneOffset();
  const local = new Date(dt.getTime() - offset * 60 * 1000);
  return local.toISOString().split("T")[0];
}

export default function ComisionesPage() {
  const {
    barbers,
    appointments,
    cashMovements,
    currentStaff,
    recordCommissionPayout,
  } = useBarberStore();

  const isAdmin = !currentStaff || currentStaff.role === "admin";
  const today = getTodayISO();

  const [period, setPeriod] = useState<PeriodMode>("month");
  const [fromDate, setFromDate] = useState(() => `${today.slice(0, 7)}-01`);
  const [toDate, setToDate] = useState(today);

  const [payoutModal, setPayoutModal] = useState<{
    barberId: string;
    barberName: string;
    suggestedAmount: number;
  } | null>(null);
  const [payoutAmount, setPayoutAmount] = useState("");
  const [payoutMethod, setPayoutMethod] = useState<PaymentMethod>("efectivo");
  const [paying, setPaying] = useState(false);

  const range = useMemo(() => {
    if (period === "today") return { from: today, to: today, label: `Hoy (${today})` };
    if (period === "week") {
      const f = shiftDaysISO(today, -6);
      return { from: f, to: today, label: `${f} al ${today}` };
    }
    if (period === "month") {
      const f = `${today.slice(0, 7)}-01`;
      return { from: f, to: today, label: `Mes ${today.slice(0, 7)}` };
    }
    return { from: fromDate, to: toDate, label: `${fromDate} al ${toDate}` };
  }, [period, today, fromDate, toDate]);

  const rows = useMemo(() => {
    const targetBarbers =
      !isAdmin && currentStaff?.barberId
        ? barbers.filter((b) => b.id === currentStaff.barberId)
        : barbers;

    return targetBarbers.map((barber) => {
      const completedAppts = appointments.filter(
        (a) =>
          a.barberId === barber.id &&
          a.status === "completado" &&
          a.appointmentDate >= range.from &&
          a.appointmentDate <= range.to
      );

      const grossServices = completedAppts.reduce(
        (sum, a) => sum + a.priceArs,
        0
      );
      const commissionEarned = Math.round(
        (grossServices * barber.commissionPct) / 100
      );
      const shopShare = grossServices - commissionEarned;

      const paidOut = cashMovements
        .filter((m) => {
          if (
            m.type !== "egreso" ||
            m.category !== "comision" ||
            m.barberId !== barber.id
          ) {
            return false;
          }
          const d = toLocalDateStr(m.createdAt);
          return d >= range.from && d <= range.to;
        })
        .reduce((sum, m) => sum + m.amountArs, 0);

      const pendingBalance = Math.max(0, commissionEarned - paidOut);

      return {
        barber,
        completedCount: completedAppts.length,
        grossServices,
        commissionEarned,
        shopShare,
        paidOut,
        pendingBalance,
      };
    });
  }, [barbers, appointments, cashMovements, range, isAdmin, currentStaff]);

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => ({
        gross: acc.gross + r.grossServices,
        commissions: acc.commissions + r.commissionEarned,
        shop: acc.shop + r.shopShare,
        pending: acc.pending + r.pendingBalance,
      }),
      { gross: 0, commissions: 0, shop: 0, pending: 0 }
    );
  }, [rows]);

  const handleConfirmPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payoutModal) return;
    const amount = Number(payoutAmount);
    if (!amount || amount <= 0) {
      toast.error("Ingresá un monto válido mayor a 0");
      return;
    }

    setPaying(true);
    const res = await recordCommissionPayout({
      barberId: payoutModal.barberId,
      amountArs: amount,
      paymentMethod: payoutMethod,
      periodLabel: range.label,
    });
    setPaying(false);

    if (!res.ok) {
      toast.error(res.error ?? "No se pudo registrar el pago");
      return;
    }
    setPayoutModal(null);
    toast.success("Pago de comisión registrado como egreso en Caja");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-sand">
          Liquidación de Comisiones
        </h1>
        <p className="text-sm text-stone-400 mt-1">
          Cálculo automático sobre turnos completados y registro de pagos en
          Caja.
        </p>
      </div>

      {/* Selector de período */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ["today", "Hoy"],
            ["week", "Últimos 7 días"],
            ["month", "Este mes"],
            ["custom", "Personalizado"],
          ] as [PeriodMode, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setPeriod(id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              period === id
                ? "bg-brass text-obsidian border-brass font-semibold"
                : "bg-charcoal border-espresso text-stone-300 hover:text-sand"
            }`}
          >
            {label}
          </button>
        ))}

        {period === "custom" && (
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

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-charcoal border border-espresso rounded-xl p-4">
          <p className="text-xs text-stone-400">Facturación Servicios</p>
          <p className="text-xl font-bold text-sand mt-1">
            {formatARS(totals.gross)}
          </p>
        </div>
        <div className="bg-charcoal border border-espresso rounded-xl p-4">
          <p className="text-xs text-stone-400">Total Comisiones</p>
          <p className="text-xl font-bold text-brass mt-1">
            {formatARS(totals.commissions)}
          </p>
        </div>
        <div className="bg-charcoal border border-espresso rounded-xl p-4">
          <p className="text-xs text-stone-400">Neto para la Barbería</p>
          <p className="text-xl font-bold text-emerald-400 mt-1">
            {formatARS(totals.shop)}
          </p>
        </div>
        <div className="bg-charcoal border border-espresso rounded-xl p-4">
          <p className="text-xs text-stone-400">Pendiente de Liquidar</p>
          <p className="text-xl font-bold text-amber-400 mt-1">
            {formatARS(totals.pending)}
          </p>
        </div>
      </div>

      {/* Tabla por barbero */}
      <div className="bg-charcoal border border-espresso rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-obsidian/60 text-stone-400 border-b border-espresso">
              <tr>
                <th className="px-4 py-3">Barbero</th>
                <th className="px-4 py-3">Turnos</th>
                <th className="px-4 py-3">Facturado</th>
                <th className="px-4 py-3">% Com.</th>
                <th className="px-4 py-3">Comisión</th>
                <th className="px-4 py-3">Local</th>
                <th className="px-4 py-3">Pagado</th>
                <th className="px-4 py-3">Saldo</th>
                {isAdmin && <th className="px-4 py-3 text-right">Acción</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-espresso">
              {rows.map((r) => (
                <tr key={r.barber.id} className="hover:bg-espresso/30">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-sand">{r.barber.name}</p>
                    <p className="text-xs text-stone-400">
                      {r.barber.specialty}
                    </p>
                  </td>
                  <td className="px-4 py-3 font-mono text-stone-300">
                    {r.completedCount}
                  </td>
                  <td className="px-4 py-3 text-sand font-medium">
                    {formatARS(r.grossServices)}
                  </td>
                  <td className="px-4 py-3 text-brass-light font-mono">
                    <span className="inline-flex items-center gap-0.5">
                      {r.barber.commissionPct}
                      <Percent className="w-3 h-3" />
                    </span>
                  </td>
                  <td className="px-4 py-3 font-semibold text-brass">
                    {formatARS(r.commissionEarned)}
                  </td>
                  <td className="px-4 py-3 text-emerald-400">
                    {formatARS(r.shopShare)}
                  </td>
                  <td className="px-4 py-3 text-stone-300">
                    {formatARS(r.paidOut)}
                  </td>
                  <td className="px-4 py-3 font-semibold text-amber-400">
                    {formatARS(r.pendingBalance)}
                  </td>
                  {isAdmin && (
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setPayoutModal({
                            barberId: r.barber.id,
                            barberName: r.barber.name,
                            suggestedAmount: r.pendingBalance,
                          });
                          setPayoutAmount(
                            String(r.pendingBalance || r.commissionEarned || "")
                          );
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brass hover:bg-brass-light text-obsidian text-xs font-semibold"
                      >
                        <Banknote className="w-3.5 h-3.5" />
                        Pagar
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {payoutModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmPayout}
            className="booking-panel-enter bg-charcoal border border-espresso rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-sand">
                  Liquidar Comisión
                </h2>
                <p className="text-xs text-stone-400 mt-0.5">
                  {payoutModal.barberName} • {range.label}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayoutModal(null)}
                className="p-1 text-stone-400 hover:text-sand"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <label className="block space-y-1">
              <span className="text-xs text-stone-400">Monto a pagar (ARS)</span>
              <input
                type="number"
                required
                min={1}
                value={payoutAmount}
                onChange={(e) => setPayoutAmount(e.target.value)}
                className="w-full bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-stone-400">Medio de pago</span>
              <select
                value={payoutMethod}
                onChange={(e) =>
                  setPayoutMethod(e.target.value as PaymentMethod)
                }
                className="w-full bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
              >
                <option value="efectivo">Efectivo</option>
                <option value="transferencia">Transferencia</option>
                <option value="mercado_pago">Mercado Pago</option>
                <option value="tarjeta">Tarjeta</option>
              </select>
            </label>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPayoutModal(null)}
                className="px-4 py-2.5 rounded-xl bg-espresso text-stone-300 text-sm"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={paying}
                className="flex-1 py-2.5 rounded-xl bg-brass hover:bg-brass-light text-obsidian font-semibold text-sm"
              >
                {paying ? "Registrando..." : "Registrar pago en Caja"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
