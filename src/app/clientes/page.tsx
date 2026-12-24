"use client";

import { useState } from "react";
import { MessageCircle, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { useBarberStore } from "@/store/useBarberStore";
import { clientSchema } from "@/lib/validations";
import { buildWhatsAppLink } from "@/lib/utils";

export default function ClientesPage() {
  const { clients, addClient } = useBarberStore();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = clientSchema.safeParse({ fullName, phone, notes });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Datos inválidos");
      return;
    }
    setIsSubmitting(true);
    const result = await addClient(parsed.data);
    setIsSubmitting(false);
    if (!result.ok) {
      toast.error(result.error ?? "No se pudo guardar el cliente");
      return;
    }
    setFullName("");
    setPhone("");
    setNotes("");
    toast.success("Cliente agregado");
  };

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-sand">Clientes</h1>

      <form
        onSubmit={handleSubmit}
        className="bg-charcoal border border-espresso rounded-xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3"
      >
        <input
          placeholder="Nombre y apellido"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
        />
        <input
          placeholder="WhatsApp (ej: 5493794...)"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
        />
        <input
          placeholder="Notas de corte (ej: Fade en 0.5)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
        />
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-brass hover:bg-brass-light disabled:opacity-60 text-obsidian font-semibold text-sm py-2"
        >
          <UserPlus className="w-4 h-4" /> {isSubmitting ? "Guardando..." : "Agregar"}
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {clients.map((c) => (
          <div
            key={c.id}
            className="bg-charcoal border border-espresso rounded-xl p-4 flex items-center justify-between"
          >
            <div>
              <p className="font-semibold text-sand">{c.fullName}</p>
              <p className="text-xs text-stone-400">{c.phone}</p>
              {c.notes && <p className="text-xs text-brass-light mt-1">{c.notes}</p>}
            </div>
            <a
              href={buildWhatsAppLink(c.phone, `Hola ${c.fullName}, ¿cómo andás?`)}
              target="_blank"
              rel="noreferrer"
              className="p-2 rounded-lg bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30"
            >
              <MessageCircle className="w-5 h-5" />
            </a>
          </div>
        ))}
      </div>
    </div>
  );
}
