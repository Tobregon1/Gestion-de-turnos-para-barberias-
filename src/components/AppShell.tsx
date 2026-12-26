"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import StoreHydrator from "@/components/StoreHydrator";
import { useBarberStore } from "@/store/useBarberStore";

const BARBER_ALLOWED_PATHS = ["/agenda", "/clientes"];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const currentStaff = useBarberStore((state) => state.currentStaff);

  const isStandalone =
    pathname.startsWith("/reservar") || pathname.startsWith("/login");

  const isBarberBlockedRoute =
    !isStandalone &&
    currentStaff?.role === "barber" &&
    !BARBER_ALLOWED_PATHS.some(
      (p) => pathname === p || pathname.startsWith(`${p}/`)
    );

  useEffect(() => {
    if (isBarberBlockedRoute) {
      router.replace("/agenda");
    }
  }, [isBarberBlockedRoute, router]);

  if (isStandalone) {
    return <>{children}</>;
  }

  return (
    <>
      <StoreHydrator />
      <div className="min-h-dvh flex flex-col md:flex-row bg-obsidian text-sand">
        <Sidebar />
        <main className="flex-1 p-4 md:p-8 max-w-6xl w-full mx-auto pb-[calc(2rem+env(safe-area-inset-bottom))]">
          {isBarberBlockedRoute ? null : children}
        </main>
      </div>
    </>
  );
}
