"use client";

import { useState } from "react";
import {
  Pencil,
  Power,
  Trash2,
  UserCheck,
  X,
  Phone,
} from "lucide-react";
import { toast } from "sonner";
import { Barber, useBarberStore } from "@/store/useBarberStore";
import { barberSchema } from "@/lib/validations";

export default function BarberosPage() {
  const { barbers, currentStaff, addBarber, updateBarber, deleteBarber } =
    useBarberStore();
  const isAdmin = !currentStaff || currentStaff.role === "admin";

  const [name, setName] = useState("");
  const [specialty, setSpecialty] = useState("Corte y Barba");
  const [phone, setPhone] = useState("");
  const [commissionPct, setCommissionPct] = useState("50");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [editing, setEditing] = useState<Barber | null>(null);
  const [editName, setEditName] = useState("");
  const [editSpecialty, setEditSpecialty] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editCommission, setEditCommission] = useState("50");
  const [savingEdit, setSavingEdit] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = barberSchema.safeParse({
      name,
      specialty,
      phone,
      commissionPct,
    });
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
    setPhone("");
    toast.success("Barbero agregado");
  };

  const openEdit = (b: Barber) => {
    setEditing(b);
    setEditName(b.name);
    setEditSpecialty(b.specialty);
    setEditPhone(b.phone ?? "");
    setEditCommission(String(b.commissionPct));
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const parsed = barberSchema.safeParse({
      name: editName,
      specialty: editSpecialty,
      phone: editPhone,
      commissionPct: editCommission,
      active: editing.active,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Datos inválidos");
      return;
    }
    setSavingEdit(true);
    const result = await updateBarber(editing.id, parsed.data);
    setSavingEdit(false);
    if (!result.ok) {
      toast.error(result.error ?? "No se pudo actualizar");
      return;
    }
    setEditing(null);
    toast.success("Barbero actualizado");
  };

  const handleToggleActive = async (b: Barber) => {
    const result = await updateBarber(b.id, { active: !b.active });
    if (!result.ok) {
      toast.error(result.error ?? "Error al cambiar estado");
      return;
    }
    toast.success(
      b.active
        ? `${b.name} pausado (oculto en reservas online)`
        : `${b.name} reactivado`
    );
  };

  const handleDelete = async (b: Barber) => {
    if (!window.confirm(`¿Eliminar a ${b.name}? Sus turnos pasados se conservarán.`))
      return;
    const result = await deleteBarber(b.id);
    if (!result.ok) {
      toast.error(result.error ?? "No se pudo eliminar");
      return;
    }
    toast.success("Barbero eliminado");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-sand">Barberos</h1>
        <p className="text-sm text-stone-400 mt-1">
          Administrá tu equipo, especialidades, WhatsApp y porcentajes de
          comisión.
        </p>
      </div>

      {isAdmin && (
        <form
          onSubmit={handleSubmit}
          className="bg-charcoal border border-espresso rounded-xl p-4 grid grid-cols-1 md:grid-cols-5 gap-3"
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
            placeholder="WhatsApp (opcional)"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
          />
          <input
            type="number"
            min={0}
            max={100}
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
            <UserCheck className="w-4 h-4" />{" "}
            {isSubmitting ? "Guardando..." : "Agregar"}
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {barbers.map((b) => (
          <div
            key={b.id}
            className={`bg-charcoal border rounded-xl p-4 space-y-3 ${
              b.active ? "border-espresso" : "border-espresso/50 opacity-65"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-sand truncate">{b.name}</p>
                <p className="text-sm text-stone-400 truncate">{b.specialty}</p>
              </div>
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full font-medium shrink-0 ${
                  b.active
                    ? "bg-emerald-500/15 text-emerald-400"
                    : "bg-stone-800 text-stone-400"
                }`}
              >
                {b.active ? "Activo" : "Pausado"}
              </span>
            </div>

            {b.phone && (
              <p className="text-xs text-stone-400 inline-flex items-center gap-1.5">
                <Phone className="w-3 h-3 text-brass" /> {b.phone}
              </p>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-espresso">
              <p className="text-xs text-brass font-medium">
                Comisión: {b.commissionPct}%
              </p>
              {isAdmin && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(b)}
                    className="p-1.5 rounded-lg bg-obsidian border border-espresso text-stone-300 hover:text-sand"
                    title="Editar"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleActive(b)}
                    className="p-1.5 rounded-lg bg-obsidian border border-espresso text-stone-300 hover:text-brass-light"
                    title={b.active ? "Pausar" : "Activar"}
                  >
                    <Power className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(b)}
                    className="p-1.5 rounded-lg bg-obsidian border border-espresso text-stone-400 hover:text-red-400"
                    title="Eliminar"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="booking-panel-enter bg-charcoal border border-espresso rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-sand">Editar Barbero</h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1 text-stone-400 hover:text-sand"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <label className="block space-y-1">
              <span className="text-xs text-stone-400">Nombre</span>
              <input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-stone-400">Especialidad</span>
              <input
                value={editSpecialty}
                onChange={(e) => setEditSpecialty(e.target.value)}
                className="w-full bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs text-stone-400">WhatsApp</span>
                <input
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-stone-400">Comisión (%)</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={editCommission}
                  onChange={(e) => setEditCommission(e.target.value)}
                  className="w-full bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
                />
              </label>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2.5 rounded-xl bg-espresso text-stone-300 text-sm"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="flex-1 py-2.5 rounded-xl bg-brass hover:bg-brass-light text-obsidian font-semibold text-sm"
              >
                {savingEdit ? "Guardando..." : "Guardar cambios"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
