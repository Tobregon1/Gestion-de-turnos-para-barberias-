import type { Metadata, Viewport } from "next";
import { Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import { Toaster } from "sonner";
import AppShell from "@/components/AppShell";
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
  description:
    "Gestión de agenda, reservas online, barberos, clientes, comisiones y caja diaria.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Barber Club",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#171513" },
    { media: "(prefers-color-scheme: light)", color: "#171513" },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" className={`${playfair.variable} ${jakarta.variable}`}>
      <body className="antialiased">
        <AppShell>{children}</AppShell>
        <Toaster richColors position="top-right" theme="dark" />
      </body>
    </html>
  );
}
