"use client";

import { useState } from "react";
import { UserCheck } from "lucide-react";
import { toast } from "sonner";
import { useBarberStore } from "@/store/useBarberStore";
import { barberSchema } from "@/lib/validations";

export default function BarberosPage() {
  const { barbers, addBarber } = useBarberStore();
  const [name, setName] = useState("");
  const [specialty, setSpecialty] = useState("Corte y Barba");
  const [commissionPct, setCommissionPct] = useState("50");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = barberSchema.safeParse({ name, specialty, commissionPct });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Datos inválidos");
      return;
    }
    setIsSubmitting(true);
    const result = await addBarber(parsed.data);
    setIsSubmitting(false);
    if (!result.ok) {
      toast.error(result.error ?? "No se pudo guardar el barbero");
      return;
    }
    setName("");
    toast.success("Barbero agregado");
  };

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-sand">Barberos</h1>

      <form
        onSubmit={handleSubmit}
        className="bg-charcoal border border-espresso rounded-xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3"
      >
        <input
          placeholder="Nombre del barbero"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
        />
        <input
          placeholder="Especialidad"
          value={specialty}
          onChange={(e) => setSpecialty(e.target.value)}
          className="bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
        />
        <input
          type="number"
          placeholder="Comisión %"
          value={commissionPct}
          onChange={(e) => setCommissionPct(e.target.value)}
          className="bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
        />
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-brass hover:bg-brass-light disabled:opacity-60 text-obsidian font-semibold text-sm py-2"
        >
          <UserCheck className="w-4 h-4" /> {isSubmitting ? "Guardando..." : "Agregar"}
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {barbers.map((b) => (
          <div key={b.id} className="bg-charcoal border border-espresso rounded-xl p-4">
            <p className="font-semibold text-sand">{b.name}</p>
            <p className="text-sm text-stone-400">{b.specialty}</p>
            <p className="text-xs text-brass mt-2">Comisión: {b.commissionPct}%</p>
          </div>
        ))}
      </div>
    </div>
  );
}
