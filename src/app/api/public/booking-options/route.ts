import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import { barbers, services } from "@/db/schema";
import { DEFAULT_SHOP_SETTINGS, getShopNow } from "@/lib/booking";
import {
  getLiveShopSettings,
  getUpcomingShopFullBlocks,
} from "@/lib/settings-server";
import { isMercadoPagoConfigured } from "@/lib/mercadopago";

export const dynamic = "force-dynamic";

export async function GET() {
  const { dateISO: todayISO } = getShopNow();

  if (!isDatabaseConfigured || !db) {
    return NextResponse.json({
      mode: "localstorage",
      todayISO,
      settings: DEFAULT_SHOP_SETTINGS,
      mercadoPagoReady: isMercadoPagoConfigured(),
      blockedDates: [],
      services: [],
      barbers: [],
    });
  }

  try {
    const [settings, blockedDates, activeServices, activeBarbers] =
      await Promise.all([
        getLiveShopSettings(),
        getUpcomingShopFullBlocks(todayISO),
        db
          .select({
            id: services.id,
            name: services.name,
            priceArs: services.priceArs,
            durationMinutes: services.durationMinutes,
          })
          .from(services)
          .where(eq(services.active, true))
          .orderBy(asc(services.createdAt)),
        db
          .select({
            id: barbers.id,
            name: barbers.name,
            specialty: barbers.specialty,
          })
          .from(barbers)
          .where(eq(barbers.active, true))
          .orderBy(asc(barbers.createdAt)),
      ]);

    return NextResponse.json({
      mode: "postgres",
      todayISO,
      settings,
      mercadoPagoReady: isMercadoPagoConfigured(),
      blockedDates,
      services: activeServices.map((s) => ({
        id: s.id,
        name: s.name,
        priceArs: Number(s.priceArs),
        durationMinutes: s.durationMinutes,
      })),
      barbers: activeBarbers,
    });
  } catch (error) {
    console.error("GET /api/public/booking-options error:", error);
    return NextResponse.json(
      { error: "No se pudieron cargar los servicios y barberos disponibles" },
      { status: 500 }
    );
  }
}
