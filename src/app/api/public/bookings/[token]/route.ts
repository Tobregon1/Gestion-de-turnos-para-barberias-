import { NextResponse } from "next/server";
import { and, asc, eq, ne, sql } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import {
  appointments,
  barberBlocks,
  barbers,
  clients,
  services,
} from "@/db/schema";
import { publicBookingActionSchema } from "@/lib/validations";
import {
  BookedInterval,
  canClientModifyBooking,
  formatBookingCode,
  getDaySchedule,
  getShopNow,
  hasOverlap,
  isBlockedForBarber,
  isClosedDate,
  isSlotWithinWorkingBlocks,
  timeToMinutes,
} from "@/lib/booking";
import { getLiveShopSettings } from "@/lib/settings-server";
import { serializeBarberBlock } from "@/lib/serializers";

export const dynamic = "force-dynamic";

function isValidToken(token: string): boolean {
  return /^[a-f0-9]{16,64}$/i.test(token);
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  if (!isValidToken(token)) {
    return NextResponse.json({ error: "Enlace de reserva inválido" }, { status: 400 });
  }

  if (!isDatabaseConfigured || !db) {
    return NextResponse.json(
      { error: "Autogestión disponible solo con base de datos conectada" },
      { status: 503 }
    );
  }

  try {
    const [settings, rows, activeBarbers] = await Promise.all([
      getLiveShopSettings(),
      db
        .select({
          appointment: appointments,
          serviceName: services.name,
          serviceDuration: services.durationMinutes,
          barberName: barbers.name,
          barberSpecialty: barbers.specialty,
          barberPhone: barbers.phone,
          clientName: clients.fullName,
        })
        .from(appointments)
        .leftJoin(services, eq(appointments.serviceId, services.id))
        .leftJoin(barbers, eq(appointments.barberId, barbers.id))
        .leftJoin(clients, eq(appointments.clientId, clients.id))
        .where(eq(appointments.manageToken, token))
        .limit(1),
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

    const row = rows[0];
    if (!row) {
      return NextResponse.json(
        { error: "Reserva no encontrada" },
        { status: 404 }
      );
    }

    const appt = row.appointment;
    const now = getShopNow();
    const mod = canClientModifyBooking(
      appt.appointmentDate,
      appt.startTime,
      settings.cancellationHoursBefore,
      now
    );

    const editableStatus =
      appt.status === "pendiente" || appt.status === "confirmado";

    return NextResponse.json({
      data: {
        id: appt.id,
        bookingCode: formatBookingCode(appt.id),
        manageToken: token,
        status: appt.status,
        appointmentDate: appt.appointmentDate,
        startTime: appt.startTime,
        serviceId: appt.serviceId,
        serviceName: row.serviceName ?? "Servicio",
        durationMinutes: row.serviceDuration ?? 30,
        barberId: appt.barberId,
        barberName: row.barberName ?? "Barbero",
        barberSpecialty: row.barberSpecialty ?? "",
        barberPhone: row.barberPhone ?? settings.shopPhone,
        clientFirstName: (row.clientName ?? "Cliente").split(" ")[0],
        priceArs: Number(appt.priceArs),
        depositAmountArs: Number(appt.depositAmountArs ?? 0),
        depositStatus: appt.depositStatus,
        paymentMethod: appt.paymentMethod,
        notes: appt.notes ?? "",
        canModify: editableStatus && mod.allowed,
        cancellationHoursBefore: settings.cancellationHoursBefore,
        shopName: settings.shopName,
        shopAddress: settings.shopAddress,
      },
      todayISO: now.dateISO,
      settings,
      barbers: activeBarbers,
    });
  } catch (error) {
    console.error("GET /api/public/bookings/[token] error:", error);
    return NextResponse.json(
      { error: "Error al consultar tu reserva" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  if (!isValidToken(token)) {
    return NextResponse.json({ error: "Enlace de reserva inválido" }, { status: 400 });
  }

  if (!isDatabaseConfigured || !db) {
    return NextResponse.json(
      { error: "Base de datos no configurada" },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const parsed = publicBookingActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Acción inválida" },
        { status: 400 }
      );
    }

    const settings = await getLiveShopSettings();
    const now = getShopNow();

    const [existing] = await db
      .select()
      .from(appointments)
      .where(eq(appointments.manageToken, token))
      .limit(1);

    if (!existing) {
      return NextResponse.json(
        { error: "Reserva no encontrada" },
        { status: 404 }
      );
    }

    if (existing.status !== "pendiente" && existing.status !== "confirmado") {
      return NextResponse.json(
        { error: "Este turno ya no puede modificarse." },
        { status: 400 }
      );
    }

    const mod = canClientModifyBooking(
      existing.appointmentDate,
      existing.startTime,
      settings.cancellationHoursBefore,
      now
    );

    if (!mod.allowed) {
      return NextResponse.json(
        {
          error: `Los cambios o cancelaciones se permiten hasta ${settings.cancellationHoursBefore} horas antes del turno. Contactanos por WhatsApp.`,
        },
        { status: 400 }
      );
    }

    if (parsed.data.action === "cancel") {
      const [cancelled] = await db
        .update(appointments)
        .set({ status: "cancelado" })
        .where(eq(appointments.id, existing.id))
        .returning();

      return NextResponse.json({
        ok: true,
        status: cancelled.status,
        message: "Tu turno fue cancelado correctamente.",
      });
    }

    // Reprogramación transaccional
    const { appointmentDate, startTime } = parsed.data;
    const requestedBarberId =
      parsed.data.barberId ?? existing.barberId ?? "any";

    if (appointmentDate < now.dateISO) {
      return NextResponse.json(
        { error: "No podés reprogramar a una fecha pasada." },
        { status: 400 }
      );
    }

    const startMinutes = timeToMinutes(startTime);
    if (
      appointmentDate === now.dateISO &&
      startMinutes < now.currentMinutes + settings.minLeadMinutesToday
    ) {
      return NextResponse.json(
        { error: "Ese horario ya pasó. Elegí otro." },
        { status: 400 }
      );
    }

    const updated = await db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtext(${`booking:${appointmentDate}`}))`
      );

      const dayBlocksRaw = await tx
        .select()
        .from(barberBlocks)
        .where(eq(barberBlocks.blockDate, appointmentDate));
      const dayBlocks = dayBlocksRaw.map(serializeBarberBlock);

      if (isClosedDate(appointmentDate, settings.weeklySchedule, dayBlocks)) {
        throw new Error("CLOSED_DAY");
      }

      const daySchedule = getDaySchedule(
        appointmentDate,
        settings.weeklySchedule
      );

      let durationMinutes = 30;
      if (existing.serviceId) {
        const [svc] = await tx
          .select({ durationMinutes: services.durationMinutes })
          .from(services)
          .where(eq(services.id, existing.serviceId))
          .limit(1);
        if (svc) durationMinutes = svc.durationMinutes;
      }

      const endMinutes = startMinutes + Math.max(15, durationMinutes);
      if (
        !isSlotWithinWorkingBlocks(startMinutes, endMinutes, daySchedule.blocks)
      ) {
        throw new Error("OUT_OF_HOURS");
      }

      const activeBarbers = await tx
        .select()
        .from(barbers)
        .where(eq(barbers.active, true));

      const dayAppts = await tx
        .select({
          id: appointments.id,
          barberId: appointments.barberId,
          startTime: appointments.startTime,
          durationMinutes: services.durationMinutes,
        })
        .from(appointments)
        .leftJoin(services, eq(appointments.serviceId, services.id))
        .where(
          and(
            eq(appointments.appointmentDate, appointmentDate),
            ne(appointments.status, "cancelado"),
            ne(appointments.id, existing.id)
          )
        );

      const intervals: BookedInterval[] = dayAppts.map((r) => {
        const s = timeToMinutes(r.startTime);
        return {
          barberId: r.barberId,
          startMinutes: s,
          endMinutes: s + (r.durationMinutes ?? 30),
        };
      });

      let chosenBarberId: string | null = null;
      if (requestedBarberId !== "any") {
        const found = activeBarbers.find((b) => b.id === requestedBarberId);
        if (!found) throw new Error("BARBER_INACTIVE");
        if (
          isBlockedForBarber(
            appointmentDate,
            startMinutes,
            endMinutes,
            found.id,
            dayBlocks
          ) ||
          hasOverlap(startMinutes, endMinutes, intervals, found.id)
        ) {
          throw new Error("CONFLICT");
        }
        chosenBarberId = found.id;
      } else {
        const free = activeBarbers.find(
          (b) =>
            !isBlockedForBarber(
              appointmentDate,
              startMinutes,
              endMinutes,
              b.id,
              dayBlocks
            ) && !hasOverlap(startMinutes, endMinutes, intervals, b.id)
        );
        if (!free) throw new Error("CONFLICT");
        chosenBarberId = free.id;
      }

      const [saved] = await tx
        .update(appointments)
        .set({
          appointmentDate,
          startTime,
          barberId: chosenBarberId,
        })
        .where(eq(appointments.id, existing.id))
        .returning();

      return saved;
    });

    return NextResponse.json({
      ok: true,
      data: {
        appointmentDate: updated.appointmentDate,
        startTime: updated.startTime,
        barberId: updated.barberId,
      },
      message: "Tu turno fue reprogramado con éxito.",
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "";
    if (msg === "CONFLICT") {
      return NextResponse.json(
        { error: "Ese horario acaba de ser ocupado. Elegí otro disponible." },
        { status: 409 }
      );
    }
    if (msg === "CLOSED_DAY") {
      return NextResponse.json(
        { error: "La barbería está cerrada ese día." },
        { status: 400 }
      );
    }
    if (msg === "OUT_OF_HOURS") {
      return NextResponse.json(
        { error: "El horario está fuera de atención." },
        { status: 400 }
      );
    }
    if (msg === "BARBER_INACTIVE") {
      return NextResponse.json(
        { error: "El barbero seleccionado no está disponible." },
        { status: 400 }
      );
    }

    console.error("PATCH /api/public/bookings/[token] error:", error);
    return NextResponse.json(
      { error: "No pudimos actualizar tu reserva" },
      { status: 500 }
    );
  }
}
