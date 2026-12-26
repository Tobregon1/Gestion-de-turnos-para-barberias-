import { NextResponse } from "next/server";
import { db, isDatabaseConfigured } from "@/db";
import { shopSettings } from "@/db/schema";
import { requireStaff } from "@/lib/auth";
import { shopSettingsSchema } from "@/lib/validations";
import { getLiveShopSettings } from "@/lib/settings-server";
import { serializeShopSettings } from "@/lib/serializers";
import { isMercadoPagoConfigured } from "@/lib/mercadopago";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireStaff({ adminOnly: true });
  if (!auth.ok) return auth.response;

  const settings = await getLiveShopSettings();
  return NextResponse.json({
    data: settings,
    mercadoPagoReady: isMercadoPagoConfigured(),
  });
}

export async function PATCH(req: Request) {
  const auth = await requireStaff({ adminOnly: true });
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = shopSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Configuración inválida" },
        { status: 400 }
      );
    }

    if (!isDatabaseConfigured || !db) {
      return NextResponse.json({ mode: "localstorage", data: parsed.data });
    }

    const d = parsed.data;
    const [saved] = await db
      .insert(shopSettings)
      .values({
        id: "default",
        shopName: d.shopName,
        shopPhone: d.shopPhone,
        shopAddress: d.shopAddress,
        slotIntervalMinutes: d.slotIntervalMinutes,
        minLeadMinutesToday: d.minLeadMinutesToday,
        maxAdvanceDays: d.maxAdvanceDays,
        cancellationHoursBefore: d.cancellationHoursBefore,
        depositEnabled: d.depositEnabled,
        depositType: d.depositType,
        depositValue: String(d.depositValue),
        weeklySchedule: d.weeklySchedule,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: shopSettings.id,
        set: {
          shopName: d.shopName,
          shopPhone: d.shopPhone,
          shopAddress: d.shopAddress,
          slotIntervalMinutes: d.slotIntervalMinutes,
          minLeadMinutesToday: d.minLeadMinutesToday,
          maxAdvanceDays: d.maxAdvanceDays,
          cancellationHoursBefore: d.cancellationHoursBefore,
          depositEnabled: d.depositEnabled,
          depositType: d.depositType,
          depositValue: String(d.depositValue),
          weeklySchedule: d.weeklySchedule,
          updatedAt: new Date(),
        },
      })
      .returning();

    return NextResponse.json({
      mode: "postgres",
      data: serializeShopSettings(saved),
    });
  } catch (error) {
    console.error("PATCH /api/settings error:", error);
    return NextResponse.json(
      { error: "Error al guardar configuración" },
      { status: 500 }
    );
  }
}
