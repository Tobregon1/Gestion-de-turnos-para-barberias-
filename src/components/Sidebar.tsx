"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  CalendarDays,
  Scissors,
  Users,
  UserCheck,
  Wallet,
  Menu,
  X,
} from "lucide-react";
import { useState } from "react";
import { useBarberStore } from "@/store/useBarberStore";

const navItems = [
  { href: "/", label: "Panel", icon: LayoutDashboard },
  { href: "/agenda", label: "Agenda", icon: CalendarDays },
  { href: "/clientes", label: "Clientes", icon: Users },
  { href: "/barberos", label: "Barberos", icon: UserCheck },
  { href: "/servicios", label: "Servicios", icon: Scissors },
  { href: "/caja", label: "Caja Diaria", icon: Wallet },
];

export default function Sidebar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const storageMode = useBarberStore((state) => state.storageMode);
  const isLoading = useBarberStore((state) => state.isLoading);
  const syncError = useBarberStore((state) => state.syncError);

  return (
    <>
      <div className="md:hidden flex items-center justify-between px-4 py-3 bg-charcoal border-b border-espresso">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-brass flex items-center justify-center text-obsidian">
            <Scissors className="w-4 h-4" />
          </div>
          <span className="font-display font-bold text-lg text-sand">Barber Club</span>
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
        } md:flex md:flex-col md:w-64 bg-charcoal border-r border-espresso md:min-h-screen shrink-0`}
      >
        <div className="hidden md:flex items-center gap-3 px-6 py-6 border-b border-espresso">
          <div className="w-9 h-9 rounded-lg bg-brass flex items-center justify-center text-obsidian">
            <Scissors className="w-5 h-5" />
          </div>
          <div>
            <p className="font-display font-bold text-lg text-sand leading-none">
              Barber Club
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
                <Icon className="w-4 h-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-espresso text-xs text-stone-400 space-y-1">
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
          <p className="text-[11px] text-stone-500">Next.js 15 • Drizzle ORM</p>
        </div>
      </aside>
    </>
  );
}
