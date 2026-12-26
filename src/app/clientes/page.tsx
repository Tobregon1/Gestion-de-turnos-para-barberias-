"use client";

import { useMemo, useState } from "react";
import {
  History,
  MessageCircle,
  Pencil,
  Search,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Client, useBarberStore } from "@/store/useBarberStore";
import { clientSchema } from "@/lib/validations";
import { buildWhatsAppLink, formatARS } from "@/lib/utils";

export default function ClientesPage() {
  const {
    clients,
    appointments,
    barbers,
    services,
    currentStaff,
    addClient,
    updateClient,
    deleteClient,
  } = useBarberStore();
  const isAdmin = !currentStaff || currentStaff.role === "admin";

  const [query, setQuery] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [editing, setEditing] = useState<Client | null>(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editNotes, setEditNotes] = useState("");

  const visitsByClient = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of appointments) {
      if (a.clientId && a.status !== "cancelado") {
        counts.set(a.clientId, (counts.get(a.clientId) ?? 0) + 1);
      }
    }
    return counts;
  }, [appointments]);

  const filteredClients = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.fullName.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.notes ?? "").toLowerCase().includes(q)
    );
  }, [clients, query]);

  const selectedHistory = useMemo(() => {
    if (!selectedClient) return [];
    return appointments
      .filter((a) => a.clientId === selectedClient.id)
      .sort((a, b) =>
        `${b.appointmentDate} ${b.startTime}`.localeCompare(
          `${a.appointmentDate} ${a.startTime}`
        )
      );
  }, [selectedClient, appointments]);

  const selectedStats = useMemo(() => {
    const completed = selectedHistory.filter((a) => a.status === "completado");
    const totalSpent = completed.reduce(
      (sum, a) => sum + a.priceArs + (a.extrasArs ?? 0),
      0
    );
    const barberCounts = new Map<string, number>();
    for (const a of selectedHistory) {
      if (a.barberId && a.status !== "cancelado") {
        barberCounts.set(a.barberId, (barberCounts.get(a.barberId) ?? 0) + 1);
      }
    }
    let favBarberId: string | null = null;
    let maxCount = 0;
    for (const [bid, cnt] of barberCounts.entries()) {
      if (cnt > maxCount) {
        maxCount = cnt;
        favBarberId = bid;
      }
    }
    const favBarber = barbers.find((b) => b.id === favBarberId)?.name ?? "—";
    return {
      visits: completed.length,
      totalSpent,
      favBarber,
      lastVisit: selectedHistory[0]?.appointmentDate ?? "Sin visitas",
    };
  }, [selectedHistory, barbers]);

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

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const parsed = clientSchema.safeParse({
      fullName: editName,
      phone: editPhone,
      notes: editNotes,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Datos inválidos");
      return;
    }
    const result = await updateClient(editing.id, parsed.data);
    if (!result.ok) {
      toast.error(result.error ?? "No se pudo actualizar");
      return;
    }
    if (selectedClient?.id === editing.id) {
      setSelectedClient({ ...editing, ...parsed.data });
    }
    setEditing(null);
    toast.success("Cliente actualizado");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-sand">Clientes</h1>
          <p className="text-sm text-stone-400 mt-1">
            Historial completo de cortes, notas técnicas y contacto directo.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            placeholder="Buscar cliente, teléfono o nota..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-charcoal border border-espresso rounded-lg pl-9 pr-3 py-2 text-sm text-sand"
          />
        </div>
      </div>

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
          <UserPlus className="w-4 h-4" />{" "}
          {isSubmitting ? "Guardando..." : "Agregar"}
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredClients.map((c) => {
          const visitsCount = visitsByClient.get(c.id) ?? 0;

          return (
            <div
              key={c.id}
              className="bg-charcoal border border-espresso rounded-xl p-4 flex items-center justify-between gap-3"
            >
              <button
                type="button"
                onClick={() => setSelectedClient(c)}
                className="text-left min-w-0 flex-1"
              >
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-sand truncate hover:text-brass-light transition-colors">
                    {c.fullName}
                  </p>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-obsidian border border-espresso text-stone-400 shrink-0">
                    {visitsCount} turno{visitsCount === 1 ? "" : "s"}
                  </span>
                </div>
                <p className="text-xs text-stone-400 mt-0.5">{c.phone}</p>
                {c.notes && (
                  <p className="text-xs text-brass-light mt-1 truncate">
                    {c.notes}
                  </p>
                )}
              </button>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setSelectedClient(c)}
                  className="p-2 rounded-lg bg-obsidian border border-espresso text-stone-300 hover:text-brass-light"
                  title="Ver ficha e historial"
                >
                  <History className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(c);
                    setEditName(c.fullName);
                    setEditPhone(c.phone);
                    setEditNotes(c.notes ?? "");
                  }}
                  className="p-2 rounded-lg bg-obsidian border border-espresso text-stone-300 hover:text-sand"
                  title="Editar"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <a
                  href={buildWhatsAppLink(
                    c.phone,
                    `Hola ${c.fullName}, ¿cómo andás?`
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="p-2 rounded-lg bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30"
                  title="Escribir por WhatsApp"
                >
                  <MessageCircle className="w-4 h-4" />
                </a>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (!window.confirm(`¿Eliminar a ${c.fullName}?`)) return;
                      const res = await deleteClient(c.id);
                      if (!res.ok) toast.error(res.error);
                      else toast.success("Cliente eliminado");
                    }}
                    className="p-2 rounded-lg bg-obsidian border border-espresso text-stone-400 hover:text-red-400"
                    title="Eliminar"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal Ficha del Cliente */}
      {selectedClient && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="booking-panel-enter bg-charcoal border border-espresso rounded-2xl max-w-lg w-full max-h-[85dvh] flex flex-col overflow-hidden">
            <div className="p-5 border-b border-espresso flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-sand">
                  {selectedClient.fullName}
                </h2>
                <p className="text-xs text-stone-400 mt-0.5">
                  {selectedClient.phone}
                </p>
                {selectedClient.notes && (
                  <p className="text-xs text-brass-light mt-1.5">
                    Notas de corte: {selectedClient.notes}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedClient(null)}
                className="p-1 text-stone-400 hover:text-sand"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 grid grid-cols-3 gap-3 border-b border-espresso">
              <div className="rounded-xl bg-obsidian border border-espresso p-3">
                <p className="text-[11px] text-stone-400">Completados</p>
                <p className="text-lg font-bold text-sand mt-0.5">
                  {selectedStats.visits}
                </p>
              </div>
              <div className="rounded-xl bg-obsidian border border-espresso p-3">
                <p className="text-[11px] text-stone-400">Total gastado</p>
                <p className="text-lg font-bold text-brass mt-0.5">
                  {formatARS(selectedStats.totalSpent)}
                </p>
              </div>
              <div className="rounded-xl bg-obsidian border border-espresso p-3">
                <p className="text-[11px] text-stone-400">Barbero habitual</p>
                <p className="text-sm font-semibold text-sand mt-1 truncate">
                  {selectedStats.favBarber}
                </p>
              </div>
            </div>

            <div className="p-5 overflow-y-auto space-y-3 flex-1">
              <h3 className="text-xs uppercase tracking-wider text-stone-400 font-semibold">
                Historial de turnos ({selectedHistory.length})
              </h3>
              {selectedHistory.length === 0 ? (
                <p className="text-sm text-stone-400">
                  Todavía no registra turnos.
                </p>
              ) : (
                <div className="divide-y divide-espresso rounded-xl bg-obsidian/70 border border-espresso">
                  {selectedHistory.map((appt) => {
                    const svc = services.find((s) => s.id === appt.serviceId);
                    const barber = barbers.find((b) => b.id === appt.barberId);
                    return (
                      <div
                        key={appt.id}
                        className="p-3.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <p className="font-medium text-sand">
                            {svc?.name ?? "Servicio"} •{" "}
                            {barber?.name ?? "Barbero"}
                          </p>
                          <p className="text-stone-400 mt-0.5">
                            {appt.appointmentDate} a las {appt.startTime} hs
                          </p>
                          {appt.notes && (
                            <p className="text-brass-light mt-0.5">
                              {appt.notes}
                            </p>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-semibold text-sand">
                            {formatARS(appt.priceArs + (appt.extrasArs ?? 0))}
                          </p>
                          <span className="capitalize text-stone-400">
                            {appt.status}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal editar cliente */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="booking-panel-enter bg-charcoal border border-espresso rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-sand">Editar Cliente</h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1 text-stone-400 hover:text-sand"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <label className="block space-y-1">
              <span className="text-xs text-stone-400">Nombre completo</span>
              <input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-stone-400">WhatsApp</span>
              <input
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                className="w-full bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-stone-400">Notas de corte</span>
              <textarea
                rows={3}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                className="w-full bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand resize-none"
              />
            </label>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2.5 rounded-xl bg-espresso text-stone-300 text-sm"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-brass hover:bg-brass-light text-obsidian font-semibold text-sm"
              >
                Guardar cambios
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
