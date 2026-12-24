import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Barber Club — Gestión de Barbería",
    short_name: "Barber Club",
    description:
      "Sistema profesional de agenda, reservas online, clientes, comisiones y caja para barberías.",
    start_url: "/",
    display: "standalone",
    background_color: "#0c0b0a",
    theme_color: "#171513",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/icon",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
    shortcuts: [
      {
        name: "Agenda de Hoy",
        short_name: "Agenda",
        url: "/agenda",
      },
      {
        name: "Portal de Reservas",
        short_name: "Reservar",
        url: "/reservar",
      },
    ],
  };
}
