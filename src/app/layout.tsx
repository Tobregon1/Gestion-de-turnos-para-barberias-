import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import AppShell from "@/components/AppShell";
import "./globals.css";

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
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
        />
      </head>
      <body className="antialiased">
        <AppShell>{children}</AppShell>
        <Toaster richColors position="top-right" theme="dark" />
      </body>
    </html>
  );
}
