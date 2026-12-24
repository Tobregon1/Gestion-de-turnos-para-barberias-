"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  CalendarDays,
  Scissors,
  Users,
  UserCheck,
  Wallet,
  Percent,
  Settings,
  Menu,
  X,
  ExternalLink,
  Copy,
  LogOut,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useBarberStore } from "@/store/useBarberStore";

const navItems = [
  { href: "/", label: "Panel", icon: LayoutDashboard, adminOnly: false },
  { href: "/agenda", label: "Agenda", icon: CalendarDays, adminOnly: false },
  { href: "/clientes", label: "Clientes", icon: Users, adminOnly: false },
  { href: "/barberos", label: "Barberos", icon: UserCheck, adminOnly: false },
  {
    href: "/servicios",
    label: "Servicios y Productos",
    icon: Scissors,
    adminOnly: false,
  },
  { href: "/caja", label: "Caja Diaria", icon: Wallet, adminOnly: false },
  {
    href: "/comisiones",
    label: "Comisiones",
    icon: Percent,
    adminOnly: false,
  },
  {
    href: "/configuracion",
    label: "Configuración",
    icon: Settings,
    adminOnly: false,
  },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const storageMode = useBarberStore((state) => state.storageMode);
  const isLoading = useBarberStore((state) => state.isLoading);
  const syncError = useBarberStore((state) => state.syncError);
  const currentStaff = useBarberStore((state) => state.currentStaff);
  const shopName = useBarberStore((state) => state.settings.shopName);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    toast.info("Sesión cerrada");
    router.replace("/login");
    router.refresh();
  };

  return (
    <>
      <div className="md:hidden flex items-center justify-between px-4 py-3 pt-[calc(0.75rem+env(safe-area-inset-top))] bg-charcoal border-b border-espresso">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-brass flex items-center justify-center text-obsidian">
            <Scissors className="w-4 h-4" />
          </div>
          <span className="font-display font-bold text-lg text-sand">
            {shopName || "Barber Club"}
          </span>
        </div>
        <button
          onClick={() => setOpen(!open)}
          className="p-2 text-stone-300 hover:text-white"
          aria-label="Abrir menú"
        >
          {open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      <aside
        className={`${
          open ? "block" : "hidden"
        } md:flex md:flex-col md:w-64 bg-charcoal border-r border-espresso md:min-h-dvh shrink-0`}
      >
        <div className="hidden md:flex items-center gap-3 px-6 py-6 border-b border-espresso">
          <div className="w-9 h-9 rounded-lg bg-brass flex items-center justify-center text-obsidian">
            <Scissors className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="font-display font-bold text-lg text-sand leading-none truncate">
              {shopName || "Barber Club"}
            </p>
            <p className="text-xs text-stone-400 mt-1">Gestión Masculina</p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-brass/15 text-brass-light border border-brass/30"
                    : "text-stone-400 hover:text-sand hover:bg-espresso/70"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="px-3 pb-3">
          <div className="rounded-xl bg-obsidian/80 border border-espresso p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-sand">
                Reservas Online
              </span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-brass/15 text-brass-light font-medium">
                Clientes
              </span>
            </div>
            <p className="text-[11px] text-stone-400 leading-relaxed">
              Compartí este enlace para que tus clientes reserven solos.
            </p>
            <div className="flex items-center gap-2">
              <Link
                href="/reservar"
                onClick={() => setOpen(false)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-brass hover:bg-brass-light text-obsidian text-xs font-semibold transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Abrir
              </Link>
              <button
                type="button"
                onClick={() => {
                  const url = `${window.location.origin}/reservar`;
                  void navigator.clipboard
                    ?.writeText(url)
                    .then(() =>
                      toast.success("Link de reservas copiado al portapapeles")
                    )
                    .catch(() => toast.info(`Compartí esta ruta: ${url}`));
                }}
                className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg bg-charcoal border border-espresso hover:border-brass/50 text-stone-300 hover:text-sand text-xs font-medium transition-colors"
                title="Copiar enlace de reservas"
              >
                <Copy className="w-3.5 h-3.5" />
                Copiar
              </button>
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-espresso text-xs text-stone-400 space-y-2.5">
          {currentStaff && (
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-espresso/80">
              <div className="min-w-0">
                <p className="text-xs font-medium text-sand truncate">
                  {currentStaff.fullName}
                </p>
                <p className="text-[10px] text-brass-light uppercase tracking-wider">
                  @{currentStaff.username} •{" "}
                  {currentStaff.role === "admin" ? "Admin" : "Barbero"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="p-1.5 rounded-lg bg-obsidian border border-espresso hover:border-red-500/40 text-stone-400 hover:text-red-400 transition-colors"
                title="Cerrar sesión"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full ${
                syncError
                  ? "bg-red-400"
                  : storageMode === "postgres"
                    ? "bg-emerald-400"
                    : isLoading
                      ? "bg-brass animate-pulse"
                      : "bg-stone-500"
              }`}
            />
            <span className="truncate">
              {syncError
                ? "Error de conexión DB"
                : isLoading
                  ? "Conectando..."
                  : storageMode === "postgres"
                    ? "Supabase (PostgreSQL)"
                    : "Modo LocalStorage"}
            </span>
          </div>
        </div>
      </aside>
    </>
  );
}
