"use client";

import { usePathname } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import StoreHydrator from "@/components/StoreHydrator";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isStandalone =
    pathname.startsWith("/reservar") || pathname.startsWith("/login");

  if (isStandalone) {
    return <>{children}</>;
  }

  return (
    <>
      <StoreHydrator />
      <div className="min-h-dvh flex flex-col md:flex-row bg-obsidian text-sand">
        <Sidebar />
        <main className="flex-1 p-4 md:p-8 max-w-6xl w-full mx-auto pb-[calc(2rem+env(safe-area-inset-bottom))]">
          {children}
        </main>
      </div>
    </>
  );
}
