import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq, ne, sql } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import {
  appointments,
  barberBlocks,
  barbers,
  clients,
  services,
} from "@/db/schema";
import { publicBookingSchema } from "@/lib/validations";
import {
  BookedInterval,
  computeDepositAmount,
  formatBookingCode,
  getDaySchedule,
  getShopNow,
  hasOverlap,
  isBlockedForBarber,
  isClosedDate,
  isSlotWithinWorkingBlocks,
  normalizePhone,
  timeToMinutes,
} from "@/lib/booking";
import { getLiveShopSettings } from "@/lib/settings-server";
import {
  createDepositPreference,
  isMercadoPagoConfigured,
} from "@/lib/mercadopago";
import { serializeBarberBlock } from "@/lib/serializers";

export const dynamic = "force-dynamic";

class BookingConflictError extends Error {
  status: number;
  constructor(message: string, status = 409) {
    super(message);
    this.status = status;
  }
}

function addDaysISO(dateISO: string, days: number): string {
  const [y, m, d] = dateISO.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days, 12, 0, 0));
  return dt.toISOString().split("T")[0];
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = publicBookingSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Revisá los datos ingresados",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const settings = await getLiveShopSettings();
    const now = getShopNow();
    const maxDateISO = addDaysISO(now.dateISO, settings.maxAdvanceDays);

    if (input.appointmentDate < now.dateISO) {
      return NextResponse.json(
        { error: "No se pueden reservar fechas pasadas." },
        { status: 400 }
      );
    }

    if (input.appointmentDate > maxDateISO) {
      return NextResponse.json(
        {
          error: `Podés reservar con hasta ${settings.maxAdvanceDays} días de anticipación.`,
        },
        { status: 400 }
      );
    }

    if (!isDatabaseConfigured || !db) {
      return NextResponse.json({
        mode: "localstorage",
        message: "Sin DATABASE_URL: reserva procesada en modo local.",
      });
    }

    const startMinutes = timeToMinutes(input.startTime);

    if (
      input.appointmentDate === now.dateISO &&
      startMinutes < now.currentMinutes + settings.minLeadMinutesToday
    ) {
      return NextResponse.json(
        { error: "Ese horario ya pasó. Elegí un horario posterior." },
        { status: 400 }
      );
    }

    const normalizedDigits = normalizePhone(input.clientPhone);
    const manageToken = crypto.randomBytes(16).toString("hex");

    const bookingReceipt = await db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtext(${`booking:${input.appointmentDate}`}))`
      );

      const dayBlocksRaw = await tx
        .select()
        .from(barberBlocks)
        .where(eq(barberBlocks.blockDate, input.appointmentDate));
      const dayBlocks = dayBlocksRaw.map(serializeBarberBlock);

      if (isClosedDate(input.appointmentDate, settings.weeklySchedule, dayBlocks)) {
        throw new BookingConflictError(
          "La barbería permanece cerrada ese día.",
          400
        );
      }

      const daySchedule = getDaySchedule(
        input.appointmentDate,
        settings.weeklySchedule
      );

      const [service] = await tx
        .select()
        .from(services)
        .where(and(eq(services.id, input.serviceId), eq(services.active, true)))
        .limit(1);

      if (!service) {
        throw new BookingConflictError(
          "El servicio seleccionado ya no está disponible.",
          404
        );
      }

      const endMinutes = startMinutes + Math.max(15, service.durationMinutes);
      if (
        !isSlotWithinWorkingBlocks(startMinutes, endMinutes, daySchedule.blocks)
      ) {
        throw new BookingConflictError(
          "El horario elegido está fuera del horario de atención.",
          400
        );
      }

      const activeBarbers = await tx
        .select()
        .from(barbers)
        .where(eq(barbers.active, true));

      if (activeBarbers.length === 0) {
        throw new BookingConflictError(
          "No hay barberos disponibles en este momento.",
          400
        );
      }

      const dayAppointments = await tx
        .select({
          barberId: appointments.barberId,
          startTime: appointments.startTime,
          durationMinutes: services.durationMinutes,
        })
        .from(appointments)
        .leftJoin(services, eq(appointments.serviceId, services.id))
        .where(
          and(
            eq(appointments.appointmentDate, input.appointmentDate),
            ne(appointments.status, "cancelado")
          )
        );

      const intervals: BookedInterval[] = dayAppointments.map((row) => {
        const s = timeToMinutes(row.startTime);
        return {
          barberId: row.barberId,
          startMinutes: s,
          endMinutes: s + (row.durationMinutes ?? 30),
        };
      });

      let chosenBarber =
        input.barberId === "any"
          ? null
          : (activeBarbers.find((b) => b.id === input.barberId) ?? null);

      if (input.barberId !== "any") {
        if (!chosenBarber) {
          throw new BookingConflictError(
            "El barbero seleccionado ya no está disponible.",
            404
          );
        }
        if (
          isBlockedForBarber(
            input.appointmentDate,
            startMinutes,
            endMinutes,
            chosenBarber.id,
            dayBlocks
          ) ||
          hasOverlap(startMinutes, endMinutes, intervals, chosenBarber.id)
        ) {
          throw new BookingConflictError(
            "Ese horario acaba de ser reservado o bloqueado. Elegí otro horario disponible.",
            409
          );
        }
      } else {
        const freeBarbers = activeBarbers.filter(
          (b) =>
            !isBlockedForBarber(
              input.appointmentDate,
              startMinutes,
              endMinutes,
              b.id,
              dayBlocks
            ) && !hasOverlap(startMinutes, endMinutes, intervals, b.id)
        );
        if (freeBarbers.length === 0) {
          throw new BookingConflictError(
            "No quedaron barberos libres en ese horario. Elegí otro horario disponible.",
            409
          );
        }

        const counts = new Map<string, number>();
        for (const row of dayAppointments) {
          if (row.barberId) {
            counts.set(row.barberId, (counts.get(row.barberId) ?? 0) + 1);
          }
        }
        freeBarbers.sort(
          (a, b) => (counts.get(a.id) ?? 0) - (counts.get(b.id) ?? 0)
        );
        chosenBarber = freeBarbers[0];
      }

      const tail10 =
        normalizedDigits.length >= 10
          ? normalizedDigits.slice(-10)
          : normalizedDigits;

      const existingClients = await tx
        .select({ id: clients.id })
        .from(clients)
        .where(
          normalizedDigits.length >= 10
            ? sql`regexp_replace(${clients.phone}, '\D', '', 'g') = ${normalizedDigits}
                  OR right(regexp_replace(${clients.phone}, '\D', '', 'g'), 10) = ${tail10}`
            : sql`regexp_replace(${clients.phone}, '\D', '', 'g') = ${normalizedDigits}`
        )
        .limit(1);

      let clientId: string;
      if (existingClients[0]) {
        clientId = existingClients[0].id;
      } else {
        const [newClient] = await tx
          .insert(clients)
          .values({
            fullName: input.clientName,
            phone: normalizedDigits,
            notes: input.notes || null,
          })
          .returning();
        clientId = newClient.id;
      }

      const servicePrice = Number(service.priceArs);
      const depositAmountArs = computeDepositAmount(servicePrice, settings);
      const depositStatus = depositAmountArs > 0 ? "pendiente" : "no_requerido";

      const [createdAppointment] = await tx
        .insert(appointments)
        .values({
          clientId,
          barberId: chosenBarber.id,
          serviceId: service.id,
          appointmentDate: input.appointmentDate,
          startTime: input.startTime,
          status: "pendiente",
          priceArs: service.priceArs,
          paymentMethod: input.paymentMethod,
          notes: input.notes || null,
          manageToken,
          depositAmountArs: String(depositAmountArs),
          depositStatus,
        })
        .returning();

      return {
        id: createdAppointment.id,
        bookingCode: formatBookingCode(createdAppointment.id),
        manageToken,
        status: createdAppointment.status,
        appointmentDate: createdAppointment.appointmentDate,
        startTime: createdAppointment.startTime,
        durationMinutes: service.durationMinutes,
        priceArs: Number(createdAppointment.priceArs),
        depositAmountArs,
        depositStatus,
        paymentMethod: createdAppointment.paymentMethod,
        serviceName: service.name,
        barberName: chosenBarber.name,
        barberSpecialty: chosenBarber.specialty,
        barberPhone: chosenBarber.phone ?? settings.shopPhone,
        shopName: settings.shopName,
        shopAddress: settings.shopAddress,
        cancellationHoursBefore: settings.cancellationHoursBefore,
        clientName: input.clientName,
        clientPhone: input.clientPhone,
        notes: createdAppointment.notes ?? "",
      };
    });

    // Si hay seña habilitada y Mercado Pago configurado, crear preferencia de Checkout Pro
    let checkoutUrl: string | null = null;
    if (bookingReceipt.depositAmountArs > 0 && isMercadoPagoConfigured()) {
      const origin =
        process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
        new URL(req.url).origin;

      const pref = await createDepositPreference({
        appointmentId: bookingReceipt.id,
        manageToken: bookingReceipt.manageToken,
        bookingCode: bookingReceipt.bookingCode,
        shopName: bookingReceipt.shopName,
        serviceName: bookingReceipt.serviceName,
        depositAmountArs: bookingReceipt.depositAmountArs,
        clientName: bookingReceipt.clientName,
        appBaseUrl: origin,
      });

      if (pref) {
        checkoutUrl = pref.checkoutUrl;
        await db
          .update(appointments)
          .set({ mpPreferenceId: pref.preferenceId })
          .where(eq(appointments.id, bookingReceipt.id));
      }
    }

    return NextResponse.json(
      {
        mode: "postgres",
        data: {
          ...bookingReceipt,
          checkoutUrl,
        },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    if (error instanceof BookingConflictError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }

    const pgCode =
      typeof error === "object" && error !== null && "code" in error
        ? String((error as { code?: unknown }).code)
        : "";
    if (pgCode === "23505") {
      return NextResponse.json(
        {
          error:
            "Ese horario acaba de ser reservado. Por favor elegí otro horario disponible.",
        },
        { status: 409 }
      );
    }

    console.error("POST /api/public/bookings error:", error);
    return NextResponse.json(
      { error: "Error interno al confirmar tu reserva" },
      { status: 500 }
    );
  }
}
