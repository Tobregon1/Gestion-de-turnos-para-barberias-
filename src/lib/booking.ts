import {
  DEFAULT_WEEKLY_SCHEDULE,
  type ScheduleTimeBlock,
  type WeeklyScheduleDay,
} from "@/db/schema";

export interface ShopScheduleSettings {
  shopName: string;
  shopPhone: string;
  shopAddress: string;
  slotIntervalMinutes: number;
  minLeadMinutesToday: number;
  maxAdvanceDays: number;
  cancellationHoursBefore: number;
  depositEnabled: boolean;
  depositType: "percentage" | "fixed";
  depositValue: number;
  weeklySchedule: WeeklyScheduleDay[];
}

export interface BarberBlockEntry {
  id?: string;
  barberId: string | null;
  blockDate: string;
  startTime: string | null;
  endTime: string | null;
  reason?: string;
}

export const BOOKING_CONFIG = {
  shopName: "Barber Club",
  timezone: "America/Argentina/Buenos_Aires",
  openHour: 9,
  closeHour: 20,
  slotIntervalMinutes: 30,
  closedWeekdays: [0] as number[],
  minLeadMinutesToday: 15,
  maxAdvanceDays: 30,
  cancellationHoursBefore: 2,
} as const;

export const DEFAULT_SHOP_SETTINGS: ShopScheduleSettings = {
  shopName: "Barber Club",
  shopPhone: "",
  shopAddress: "",
  slotIntervalMinutes: 30,
  minLeadMinutesToday: 15,
  maxAdvanceDays: 30,
  cancellationHoursBefore: 2,
  depositEnabled: false,
  depositType: "percentage",
  depositValue: 30,
  weeklySchedule: DEFAULT_WEEKLY_SCHEDULE,
};

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function minutesToTime(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function getShopNow(): { dateISO: string; currentMinutes: number } {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: BOOKING_CONFIG.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const parts = formatter.formatToParts(new Date());
  const map: Record<string, string> = {};
  for (const part of parts) {
    map[part.type] = part.value;
  }

  const hour = Number(map.hour === "24" ? "0" : map.hour);
  const minute = Number(map.minute);

  return {
    dateISO: `${map.year}-${map.month}-${map.day}`,
    currentMinutes: hour * 60 + minute,
  };
}

export function getWeekdayFromISO(dateISO: string): number {
  const [year, month, day] = dateISO.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12, 0, 0)).getUTCDay();
}

export function getDaySchedule(
  dateISO: string,
  weeklySchedule: WeeklyScheduleDay[] = DEFAULT_WEEKLY_SCHEDULE
): { open: boolean; blocks: ScheduleTimeBlock[] } {
  const weekday = getWeekdayFromISO(dateISO);
  const found = weeklySchedule.find((d) => d.day === weekday);
  if (!found || !found.open || !found.blocks.length) {
    return { open: false, blocks: [] };
  }
  return { open: true, blocks: found.blocks };
}

export function isClosedDate(
  dateISO: string,
  weeklySchedule: WeeklyScheduleDay[] = DEFAULT_WEEKLY_SCHEDULE,
  blocks: BarberBlockEntry[] = []
): boolean {
  const daySched = getDaySchedule(dateISO, weeklySchedule);
  if (!daySched.open) return true;
  // Un bloqueo global de día completo (barberId === null && !startTime) cierra el local ese día
  const fullShopBlock = blocks.some(
    (b) => b.blockDate === dateISO && b.barberId === null && !b.startTime
  );
  return fullShopBlock;
}

export function isSlotWithinWorkingBlocks(
  startMinutes: number,
  endMinutes: number,
  blocks: ScheduleTimeBlock[]
): boolean {
  return blocks.some((b) => {
    const open = timeToMinutes(b.start);
    const close = timeToMinutes(b.end);
    return startMinutes >= open && endMinutes <= close;
  });
}

export function isBlockedForBarber(
  dateISO: string,
  startMinutes: number,
  endMinutes: number,
  barberId: string,
  blocks: BarberBlockEntry[]
): boolean {
  for (const block of blocks) {
    if (block.blockDate !== dateISO) continue;
    if (block.barberId !== null && block.barberId !== barberId) continue;
    if (!block.startTime || !block.endTime) {
      return true; // Día completo bloqueado
    }
    const bStart = timeToMinutes(block.startTime);
    const bEnd = timeToMinutes(block.endTime);
    if (startMinutes < bEnd && endMinutes > bStart) {
      return true;
    }
  }
  return false;
}

export function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, "");
}

export function formatBookingCode(uuid: string): string {
  return `BC-${uuid.replace(/-/g, "").slice(0, 6).toUpperCase()}`;
}

export function formatDateLongES(dateISO: string): string {
  const [year, month, day] = dateISO.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  return new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(date);
}

export function formatScheduleSummary(
  weeklySchedule: WeeklyScheduleDay[] = DEFAULT_WEEKLY_SCHEDULE
): string {
  const openDays = weeklySchedule.filter((d) => d.open && d.blocks.length > 0);
  if (openDays.length === 0) return "Consultar horarios";
  const first = openDays[0].blocks
    .map((b) => `${b.start}–${b.end}`)
    .join(" y ");
  const names = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
  const dayLabel =
    openDays.length === 6 && !weeklySchedule[0]?.open
      ? "Lun a Sáb"
      : openDays.length === 7
        ? "Todos los días"
        : openDays.map((d) => names[d.day]).join(", ");
  return `${dayLabel} • ${first}`;
}

export function computeDepositAmount(
  priceArs: number,
  settings: Pick<
    ShopScheduleSettings,
    "depositEnabled" | "depositType" | "depositValue"
  >
): number {
  if (!settings.depositEnabled || settings.depositValue <= 0 || priceArs <= 0) {
    return 0;
  }
  const raw =
    settings.depositType === "percentage"
      ? Math.round((priceArs * Math.min(100, settings.depositValue)) / 100)
      : Math.round(settings.depositValue);
  return Math.max(0, Math.min(priceArs, raw));
}

export function canClientModifyBooking(
  appointmentDate: string,
  startTime: string,
  cancellationHoursBefore: number,
  now = getShopNow()
): { allowed: boolean; hoursRemaining: number } {
  const [ay, am, ad] = appointmentDate.split("-").map(Number);
  const [ny, nm, nd] = now.dateISO.split("-").map(Number);
  const apptUtcDays = Date.UTC(ay, am - 1, ad) / 86_400_000;
  const nowUtcDays = Date.UTC(ny, nm - 1, nd) / 86_400_000;
  const diffMinutes =
    (apptUtcDays - nowUtcDays) * 1440 +
    (timeToMinutes(startTime) - now.currentMinutes);
  const hoursRemaining = diffMinutes / 60;
  return {
    allowed: hoursRemaining >= cancellationHoursBefore,
    hoursRemaining,
  };
}

export interface BookedInterval {
  barberId: string | null;
  startMinutes: number;
  endMinutes: number;
}

export function hasOverlap(
  candidateStart: number,
  candidateEnd: number,
  intervals: BookedInterval[],
  barberId: string
): boolean {
  for (const interval of intervals) {
    if (interval.barberId !== barberId) continue;
    if (
      candidateStart < interval.endMinutes &&
      candidateEnd > interval.startMinutes
    ) {
      return true;
    }
  }
  return false;
}

export interface AvailabilitySlot {
  time: string;
  available: boolean;
  period: "manana" | "tarde";
  availableBarberIds: string[];
}

export function computeAvailabilitySlots(params: {
  dateISO: string;
  serviceDurationMinutes: number;
  activeBarberIds: string[];
  selectedBarberId: string | "any";
  bookedIntervals: BookedInterval[];
  blocks?: BarberBlockEntry[];
  settings?: ShopScheduleSettings;
  now?: { dateISO: string; currentMinutes: number };
}): AvailabilitySlot[] {
  const {
    dateISO,
    serviceDurationMinutes,
    activeBarberIds,
    selectedBarberId,
    bookedIntervals,
    blocks = [],
    settings = DEFAULT_SHOP_SETTINGS,
    now = getShopNow(),
  } = params;

  const daySched = getDaySchedule(dateISO, settings.weeklySchedule);
  if (
    !daySched.open ||
    isClosedDate(dateISO, settings.weeklySchedule, blocks) ||
    dateISO < now.dateISO ||
    activeBarberIds.length === 0
  ) {
    return [];
  }

  const candidateBarbers =
    selectedBarberId === "any"
      ? activeBarberIds
      : activeBarberIds.filter((id) => id === selectedBarberId);

  if (candidateBarbers.length === 0) {
    return [];
  }

  const duration = Math.max(15, serviceDurationMinutes);
  const interval = settings.slotIntervalMinutes || 30;
  const slots: AvailabilitySlot[] = [];
  const seenTimes = new Set<string>();

  for (const block of daySched.blocks) {
    const openMinutes = timeToMinutes(block.start);
    const closeMinutes = timeToMinutes(block.end);

    for (
      let start = openMinutes;
      start + duration <= closeMinutes;
      start += interval
    ) {
      const timeStr = minutesToTime(start);
      if (seenTimes.has(timeStr)) continue;
      seenTimes.add(timeStr);

      const end = start + duration;
      const isPastToday =
        dateISO === now.dateISO &&
        start < now.currentMinutes + settings.minLeadMinutesToday;

      const freeBarbers = isPastToday
        ? []
        : candidateBarbers.filter(
            (barberId) =>
              !isBlockedForBarber(dateISO, start, end, barberId, blocks) &&
              !hasOverlap(start, end, bookedIntervals, barberId)
          );

      slots.push({
        time: timeStr,
        available: freeBarbers.length > 0,
        period: start < 13 * 60 ? "manana" : "tarde",
        availableBarberIds: freeBarbers,
      });
    }
  }

  slots.sort((a, b) => a.time.localeCompare(b.time));
  return slots;
}

export function buildCalendarICS(params: {
  bookingCode: string;
  shopName?: string;
  serviceName: string;
  barberName: string;
  appointmentDate: string;
  startTime: string;
  durationMinutes: number;
  shopAddress?: string;
}): string {
  const {
    bookingCode,
    shopName = BOOKING_CONFIG.shopName,
    serviceName,
    barberName,
    appointmentDate,
    startTime,
    durationMinutes,
    shopAddress,
  } = params;

  const startMins = timeToMinutes(startTime);
  const endMins = startMins + durationMinutes;
  const endTime = minutesToTime(endMins);

  const dateCompact = appointmentDate.replace(/-/g, "");
  const dtStart = `${dateCompact}T${startTime.replace(":", "")}00`;
  const dtEnd = `${dateCompact}T${endTime.replace(":", "")}00`;
  const dtStamp = new Date()
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Barber Club//Turnos Online//ES",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${bookingCode}@barberclub.local`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART;TZID=${BOOKING_CONFIG.timezone}:${dtStart}`,
    `DTEND;TZID=${BOOKING_CONFIG.timezone}:${dtEnd}`,
    `SUMMARY:${shopName} — ${serviceName}`,
    `DESCRIPTION:Reserva #${bookingCode} con ${barberName}.`,
    ...(shopAddress ? [`LOCATION:${shopAddress}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return lines.join("\r\n");
}
