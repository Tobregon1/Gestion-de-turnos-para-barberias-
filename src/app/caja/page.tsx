"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { useBarberStore } from "@/store/useBarberStore";
import { cashMovementSchema, PaymentMethod } from "@/lib/validations";
import { formatARS } from "@/lib/utils";

export default function CajaPage() {
  const { cashMovements, addCashMovement } = useBarberStore();
  const [type, setType] = useState<"ingreso" | "egreso">("ingreso");
  const [amountArs, setAmountArs] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("efectivo");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const ingresos = cashMovements
    .filter((m) => m.type === "ingreso")
    .reduce((acc, m) => acc + m.amountArs, 0);
  const egresos = cashMovements
    .filter((m) => m.type === "egreso")
    .reduce((acc, m) => acc + m.amountArs, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = cashMovementSchema.safeParse({
      type,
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

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-sand">Caja Diaria</h1>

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

      <div className="bg-charcoal border border-espresso rounded-xl divide-y divide-espresso">
        {cashMovements.length === 0 ? (
          <p className="p-6 text-sm text-stone-400">
            Todavía no hay movimientos. Al marcar un turno como
            &quot;completado&quot; en Agenda, se suma acá automáticamente.
          </p>
        ) : (
          cashMovements.map((m) => (
            <div key={m.id} className="p-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-sand">{m.description}</p>
                <p className="text-xs text-stone-400 capitalize">
                  {m.paymentMethod.replace("_", " ")} •{" "}
                  {new Date(m.createdAt).toLocaleString("es-AR")}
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
