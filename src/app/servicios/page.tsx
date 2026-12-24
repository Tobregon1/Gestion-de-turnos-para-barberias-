"use client";

import { useState } from "react";
import {
  Package,
  Pencil,
  Power,
  Scissors,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Product, Service, useBarberStore } from "@/store/useBarberStore";
import { productSchema, serviceSchema } from "@/lib/validations";
import { formatARS } from "@/lib/utils";

export default function ServiciosPage() {
  const {
    services,
    products,
    currentStaff,
    addService,
    updateService,
    deleteService,
    addProduct,
    updateProduct,
    deleteProduct,
  } = useBarberStore();

  const isAdmin = !currentStaff || currentStaff.role === "admin";
  const [tab, setTab] = useState<"services" | "products">("services");

  // Nuevo servicio
  const [name, setName] = useState("");
  const [priceArs, setPriceArs] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("30");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Nuevo producto
  const [prodName, setProdName] = useState("");
  const [prodPrice, setProdPrice] = useState("");
  const [prodStock, setProdStock] = useState("10");
  const [isSubmittingProd, setIsSubmittingProd] = useState(false);

  // Edición servicio
  const [editSvc, setEditSvc] = useState<Service | null>(null);
  const [editSvcName, setEditSvcName] = useState("");
  const [editSvcPrice, setEditSvcPrice] = useState("");
  const [editSvcDuration, setEditSvcDuration] = useState("30");

  // Edición producto
  const [editProd, setEditProd] = useState<Product | null>(null);
  const [editProdName, setEditProdName] = useState("");
  const [editProdPrice, setEditProdPrice] = useState("");
  const [editProdStock, setEditProdStock] = useState("0");

  const handleSubmitService = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = serviceSchema.safeParse({
      name,
      priceArs,
      durationMinutes,
    });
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

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editSvc) return;
    const parsed = serviceSchema.safeParse({
      name: editSvcName,
      priceArs: editSvcPrice,
      durationMinutes: editSvcDuration,
      active: editSvc.active,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Datos inválidos");
      return;
    }
    const result = await updateService(editSvc.id, parsed.data);
    if (!result.ok) {
      toast.error(result.error ?? "No se pudo actualizar");
      return;
    }
    setEditSvc(null);
    toast.success("Servicio actualizado");
  };

  const handleSubmitProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = productSchema.safeParse({
      name: prodName,
      priceArs: prodPrice,
      stock: prodStock,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Datos inválidos");
      return;
    }
    setIsSubmittingProd(true);
    const result = await addProduct(parsed.data);
    setIsSubmittingProd(false);
    if (!result.ok) {
      toast.error(result.error ?? "No se pudo crear el producto");
      return;
    }
    setProdName("");
    setProdPrice("");
    setProdStock("10");
    toast.success("Producto agregado al inventario");
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editProd) return;
    const parsed = productSchema.safeParse({
      name: editProdName,
      priceArs: editProdPrice,
      stock: editProdStock,
      active: editProd.active,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Datos inválidos");
      return;
    }
    const result = await updateProduct(editProd.id, parsed.data);
    if (!result.ok) {
      toast.error(result.error ?? "No se pudo actualizar");
      return;
    }
    setEditProd(null);
    toast.success("Producto actualizado");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-sand">
            Servicios y Productos
          </h1>
          <p className="text-sm text-stone-400 mt-1">
            Editá precios, duraciones y stock de productos vendibles al cobrar
            turnos.
          </p>
        </div>

        <div className="inline-flex bg-charcoal border border-espresso rounded-xl p-1">
          <button
            type="button"
            onClick={() => setTab("services")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
              tab === "services"
                ? "bg-brass text-obsidian"
                : "text-stone-400 hover:text-sand"
            }`}
          >
            Servicios ({services.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("products")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
              tab === "products"
                ? "bg-brass text-obsidian"
                : "text-stone-400 hover:text-sand"
            }`}
          >
            Productos ({products.length})
          </button>
        </div>
      </div>

      {tab === "services" ? (
        <>
          {isAdmin && (
            <form
              onSubmit={handleSubmitService}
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
                <Scissors className="w-4 h-4" />{" "}
                {isSubmitting ? "Guardando..." : "Agregar"}
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {services.map((s) => (
              <div
                key={s.id}
                className={`bg-charcoal border rounded-xl p-4 flex items-center justify-between gap-4 ${
                  s.active ? "border-espresso" : "border-espresso/50 opacity-60"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-sand truncate">{s.name}</p>
                    {!s.active && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-stone-800 text-stone-400">
                        Pausado
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-stone-400">
                    {s.durationMinutes} minutos
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-lg font-bold text-brass">
                    {formatARS(s.priceArs)}
                  </span>
                  {isAdmin && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditSvc(s);
                          setEditSvcName(s.name);
                          setEditSvcPrice(String(s.priceArs));
                          setEditSvcDuration(String(s.durationMinutes));
                        }}
                        className="p-1.5 rounded-lg bg-obsidian border border-espresso text-stone-300 hover:text-sand"
                        title="Editar"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await updateService(s.id, {
                            active: !s.active,
                          });
                          if (!res.ok) toast.error(res.error);
                          else
                            toast.success(
                              s.active ? "Servicio pausado" : "Servicio activado"
                            );
                        }}
                        className="p-1.5 rounded-lg bg-obsidian border border-espresso text-stone-300 hover:text-brass-light"
                        title={s.active ? "Pausar" : "Activar"}
                      >
                        <Power className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!window.confirm(`¿Eliminar "${s.name}"?`)) return;
                          const res = await deleteService(s.id);
                          if (!res.ok) toast.error(res.error);
                          else toast.success("Servicio eliminado");
                        }}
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
        </>
      ) : (
        <>
          {isAdmin && (
            <form
              onSubmit={handleSubmitProduct}
              className="bg-charcoal border border-espresso rounded-xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3"
            >
              <input
                placeholder="Ej: Pomada Mate 100g"
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
                className="bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
              />
              <input
                type="number"
                placeholder="Precio en ARS"
                value={prodPrice}
                onChange={(e) => setProdPrice(e.target.value)}
                className="bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
              />
              <input
                type="number"
                min={0}
                placeholder="Stock inicial"
                value={prodStock}
                onChange={(e) => setProdStock(e.target.value)}
                className="bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
              />
              <button
                type="submit"
                disabled={isSubmittingProd}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-brass hover:bg-brass-light disabled:opacity-60 text-obsidian font-semibold text-sm py-2"
              >
                <Package className="w-4 h-4" />{" "}
                {isSubmittingProd ? "Guardando..." : "Agregar producto"}
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {products.map((p) => (
              <div
                key={p.id}
                className={`bg-charcoal border rounded-xl p-4 flex items-center justify-between gap-4 ${
                  p.active ? "border-espresso" : "border-espresso/50 opacity-60"
                }`}
              >
                <div className="min-w-0">
                  <p className="font-semibold text-sand truncate">{p.name}</p>
                  <p
                    className={`text-xs mt-0.5 ${
                      p.stock <= 2 ? "text-amber-400" : "text-stone-400"
                    }`}
                  >
                    Stock disponible: {p.stock} u.
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-lg font-bold text-brass">
                    {formatARS(p.priceArs)}
                  </span>
                  {isAdmin && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditProd(p);
                          setEditProdName(p.name);
                          setEditProdPrice(String(p.priceArs));
                          setEditProdStock(String(p.stock));
                        }}
                        className="p-1.5 rounded-lg bg-obsidian border border-espresso text-stone-300 hover:text-sand"
                        title="Editar"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await updateProduct(p.id, {
                            active: !p.active,
                          });
                          if (!res.ok) toast.error(res.error);
                          else
                            toast.success(
                              p.active ? "Producto pausado" : "Producto activado"
                            );
                        }}
                        className="p-1.5 rounded-lg bg-obsidian border border-espresso text-stone-300 hover:text-brass-light"
                        title={p.active ? "Pausar" : "Activar"}
                      >
                        <Power className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!window.confirm(`¿Eliminar "${p.name}"?`)) return;
                          const res = await deleteProduct(p.id);
                          if (!res.ok) toast.error(res.error);
                          else toast.success("Producto eliminado");
                        }}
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
        </>
      )}

      {/* Modal editar servicio */}
      {editSvc && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveService}
            className="booking-panel-enter bg-charcoal border border-espresso rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-sand">Editar Servicio</h2>
              <button
                type="button"
                onClick={() => setEditSvc(null)}
                className="p-1 text-stone-400 hover:text-sand"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <label className="block space-y-1">
              <span className="text-xs text-stone-400">Nombre</span>
              <input
                value={editSvcName}
                onChange={(e) => setEditSvcName(e.target.value)}
                className="w-full bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs text-stone-400">Precio (ARS)</span>
                <input
                  type="number"
                  value={editSvcPrice}
                  onChange={(e) => setEditSvcPrice(e.target.value)}
                  className="w-full bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-stone-400">Duración (min)</span>
                <input
                  type="number"
                  value={editSvcDuration}
                  onChange={(e) => setEditSvcDuration(e.target.value)}
                  className="w-full bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
                />
              </label>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditSvc(null)}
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

      {/* Modal editar producto */}
      {editProd && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveProduct}
            className="booking-panel-enter bg-charcoal border border-espresso rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-sand">Editar Producto</h2>
              <button
                type="button"
                onClick={() => setEditProd(null)}
                className="p-1 text-stone-400 hover:text-sand"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <label className="block space-y-1">
              <span className="text-xs text-stone-400">Nombre</span>
              <input
                value={editProdName}
                onChange={(e) => setEditProdName(e.target.value)}
                className="w-full bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs text-stone-400">Precio (ARS)</span>
                <input
                  type="number"
                  value={editProdPrice}
                  onChange={(e) => setEditProdPrice(e.target.value)}
                  className="w-full bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-stone-400">Stock</span>
                <input
                  type="number"
                  min={0}
                  value={editProdStock}
                  onChange={(e) => setEditProdStock(e.target.value)}
                  className="w-full bg-obsidian border border-espresso rounded-lg px-3 py-2 text-sm text-sand"
                />
              </label>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditProd(null)}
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
