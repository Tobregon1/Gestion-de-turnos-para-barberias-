import type { Metadata } from "next";
import BookingWizard from "@/components/BookingWizard";

export const metadata: Metadata = {
  title: "Reservar Turno | Barber Club",
  description:
    "Reservá tu turno online en Barber Club eligiendo servicio, barbero, fecha y horario disponible.",
};

export default function ReservarPage() {
  return <BookingWizard />;
}
