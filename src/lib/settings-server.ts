import { eq, gte } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import { barberBlocks, shopSettings } from "@/db/schema";
import {
  DEFAULT_SHOP_SETTINGS,
  type BarberBlockEntry,
  type ShopScheduleSettings,
} from "@/lib/booking";
import {
  serializeBarberBlock,
  serializeShopSettings,
} from "@/lib/serializers";

export async function getLiveShopSettings(): Promise<ShopScheduleSettings> {
  if (!isDatabaseConfigured || !db) {
    return DEFAULT_SHOP_SETTINGS;
  }

  try {
    const [row] = await db
      .select()
      .from(shopSettings)
      .where(eq(shopSettings.id, "default"))
      .limit(1);

    return serializeShopSettings(row);
  } catch (error) {
    console.error("getLiveShopSettings fallback:", error);
    return DEFAULT_SHOP_SETTINGS;
  }
}

export async function getBlocksForDate(
  dateISO: string
): Promise<BarberBlockEntry[]> {
  if (!isDatabaseConfigured || !db) return [];
  const rows = await db
    .select()
    .from(barberBlocks)
    .where(eq(barberBlocks.blockDate, dateISO));
  return rows.map(serializeBarberBlock);
}

export async function getUpcomingShopFullBlocks(
  fromDateISO: string
): Promise<string[]> {
  if (!isDatabaseConfigured || !db) return [];
  const rows = await db
    .select()
    .from(barberBlocks)
    .where(gte(barberBlocks.blockDate, fromDateISO));
  return rows
    .filter((r) => r.barberId === null && !r.startTime)
    .map((r) => r.blockDate);
}
