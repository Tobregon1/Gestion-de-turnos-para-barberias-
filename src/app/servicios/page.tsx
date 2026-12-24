"use client";

import { useState } from "react";
import { Scissors } from "lucide-react";
import { toast } from "sonner";
import { useBarberStore } from "@/store/useBarberStore";
import { serviceSchema } from "@/lib/validations";
import { formatARS } from "@/lib/utils";

export default function ServiciosPage() {
  const { services, addService } = useBarberStore();
  const [name, setName] = useState("");
  const [priceArs, setPriceArs] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("30");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = serviceSchema.safeParse({ name, priceArs, durationMinutes });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Datos inválidos");
      return;
    }
    setIsSubmitting(true);
    const result = await addService(parsed.data);
    setIsSubmitting(false);
    if (!result.ok) {
      toast.error(result.error ?? "No se pudo guardar el servicio");
      return;
    }
    setName("");
    setPriceArs("");
    toast.success("Servicio agregado");
  };

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-sand">Servicios y Precios</h1>

      <form
        onSubmit={handleSubmit}
        className="bg-charcoal border border-espresso rounded-xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3"
      >
        <input
          placeholder="Ej: Corte + Barba"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
        />
        <input
          type="number"
          placeholder="Precio en ARS"
          value={priceArs}
          onChange={(e) => setPriceArs(e.target.value)}
          className="bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
        />
        <input
          type="number"
          placeholder="Duración (min)"
          value={durationMinutes}
          onChange={(e) => setDurationMinutes(e.target.value)}
          className="bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
        />
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-brass hover:bg-brass-light disabled:opacity-60 text-obsidian font-semibold text-sm py-2"
        >
          <Scissors className="w-4 h-4" /> {isSubmitting ? "Guardando..." : "Agregar"}
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {services.map((s) => (
          <div
            key={s.id}
            className="bg-charcoal border border-espresso rounded-xl p-4 flex items-center justify-between"
          >
            <div>
              <p className="font-semibold text-sand">{s.name}</p>
              <p className="text-xs text-stone-400">{s.durationMinutes} minutos</p>
            </div>
            <span className="text-lg font-bold text-brass">{formatARS(s.priceArs)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
