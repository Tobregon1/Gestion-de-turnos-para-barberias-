import { NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import {
  appointments,
  barberBlocks,
  barbers,
  cashMovements,
  clients,
  products,
  services,
  shopSettings,
  staffProfiles,
} from "@/db/schema";
import { requireStaff } from "@/lib/auth";
import { isMercadoPagoConfigured } from "@/lib/mercadopago";
import {
  serializeAppointment,
  serializeBarber,
  serializeBarberBlock,
  serializeCashMovement,
  serializeClient,
  serializeProduct,
  serializeService,
  serializeShopSettings,
  serializeStaffProfile,
} from "@/lib/serializers";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireStaff();
  if (!auth.ok) return auth.response;

  if (!isDatabaseConfigured || !db) {
    return NextResponse.json({ mode: "localstorage", data: null });
  }

  try {
    const isAdmin = !auth.staff || auth.staff.role === "admin";
    const linkedBarberId =
      !isAdmin && auth.staff?.barberId ? auth.staff.barberId : null;

    const [
      barberRows,
      serviceRows,
      productRows,
      clientRows,
      appointmentRows,
      cashRows,
      settingsRows,
      blockRows,
      staffRows,
    ] = await Promise.all([
      db.select().from(barbers).orderBy(asc(barbers.createdAt)),
      db.select().from(services).orderBy(asc(services.createdAt)),
      db.select().from(products).orderBy(asc(products.createdAt)),
      db.select().from(clients).orderBy(desc(clients.createdAt)),
      linkedBarberId
        ? db
            .select()
            .from(appointments)
            .where(eq(appointments.barberId, linkedBarberId))
            .orderBy(asc(appointments.appointmentDate), asc(appointments.startTime))
        : db
            .select()
            .from(appointments)
            .orderBy(asc(appointments.appointmentDate), asc(appointments.startTime)),
      linkedBarberId
        ? db
            .select()
            .from(cashMovements)
            .where(eq(cashMovements.barberId, linkedBarberId))
            .orderBy(desc(cashMovements.createdAt))
        : db
            .select()
            .from(cashMovements)
            .orderBy(desc(cashMovements.createdAt)),
      db
        .select()
        .from(shopSettings)
        .where(eq(shopSettings.id, "default"))
        .limit(1),
      db
        .select()
        .from(barberBlocks)
        .orderBy(asc(barberBlocks.blockDate), asc(barberBlocks.startTime)),
      isAdmin
        ? db.select().from(staffProfiles).orderBy(asc(staffProfiles.createdAt))
        : Promise.resolve([]),
    ]);

    return NextResponse.json({
      mode: "postgres",
      data: {
        barbers: barberRows.map(serializeBarber),
        services: serviceRows.map(serializeService),
        products: productRows.map(serializeProduct),
        clients: clientRows.map(serializeClient),
        appointments: appointmentRows.map(serializeAppointment),
        cashMovements: cashRows.map(serializeCashMovement),
        settings: serializeShopSettings(settingsRows[0]),
        blocks: blockRows.map(serializeBarberBlock),
        staffList: staffRows.map(serializeStaffProfile),
        currentStaff: auth.staff,
        mercadoPagoReady: isMercadoPagoConfigured(),
      },
    });
  } catch (error) {
    console.error("GET /api/bootstrap error:", error);
    return NextResponse.json(
      { error: "Error al cargar datos desde Supabase" },
      { status: 500 }
    );
  }
}
