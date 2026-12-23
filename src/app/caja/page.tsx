"use client";

import { useBarberStore } from "@/store/useBarberStore";
import { formatARS } from "@/lib/utils";

export default function CajaPage() {
  const { cashMovements } = useBarberStore();

  const ingresos = cashMovements
    .filter((m) => m.type === "ingreso")
    .reduce((acc, m) => acc + m.amountArs, 0);
  const egresos = cashMovements
    .filter((m) => m.type === "egreso")
    .reduce((acc, m) => acc + m.amountArs, 0);

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-sand">Caja Diaria</h1>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-charcoal border border-espresso rounded-xl p-4">
          <p className="text-xs text-stone-400">Ingresos</p>
          <p className="text-xl font-bold text-emerald-400 mt-1">{formatARS(ingresos)}</p>
        </div>
        <div className="bg-charcoal border border-espresso rounded-xl p-4">
          <p className="text-xs text-stone-400">Egresos</p>
          <p className="text-xl font-bold text-red-400 mt-1">{formatARS(egresos)}</p>
        </div>
        <div className="bg-charcoal border border-espresso rounded-xl p-4">
          <p className="text-xs text-stone-400">Saldo Neto</p>
          <p className="text-xl font-bold text-brass mt-1">{formatARS(ingresos - egresos)}</p>
        </div>
      </div>

      <div className="bg-charcoal border border-espresso rounded-xl divide-y divide-espresso">
        {cashMovements.length === 0 ? (
          <p className="p-6 text-sm text-stone-400">
            Todavía no hay movimientos. Al marcar un turno como &quot;completado&quot; en Agenda, se suma acá automáticamente.
          </p>
        ) : (
          cashMovements.map((m) => (
            <div key={m.id} className="p-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-sand">{m.description}</p>
                <p className="text-xs text-stone-400 capitalize">
                  {m.paymentMethod.replace("_", " ")} • {new Date(m.createdAt).toLocaleString("es-AR")}
                </p>
              </div>
              <span
                className={`font-semibold text-sm ${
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
