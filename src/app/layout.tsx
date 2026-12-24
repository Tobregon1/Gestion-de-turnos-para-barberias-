import type { Metadata } from "next";
import { Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import { Toaster } from "sonner";
import Sidebar from "@/components/Sidebar";
import StoreHydrator from "@/components/StoreHydrator";
import "./globals.css";

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
  weight: ["500", "600", "700"],
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Barber Club | Sistema de Gestión para Barberías",
  description: "Gestión de agenda, barberos, clientes y caja diaria.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" className={`${playfair.variable} ${jakarta.variable}`}>
      <body className="antialiased">
        <StoreHydrator />
        <div className="min-h-screen flex flex-col md:flex-row bg-obsidian text-sand">
          <Sidebar />
          <main className="flex-1 p-4 md:p-8 max-w-6xl w-full mx-auto">
            {children}
          </main>
        </div>
        <Toaster richColors position="top-right" theme="dark" />
      </body>
    </html>
  );
}
