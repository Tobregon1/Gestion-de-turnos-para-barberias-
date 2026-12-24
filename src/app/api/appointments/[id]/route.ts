import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, isDatabaseConfigured } from "@/db";
import { appointments, cashMovements, clients, services } from "@/db/schema";
import { appointmentStatusEnum } from "@/lib/validations";
import {
  serializeAppointment,
  serializeCashMovement,
} from "@/lib/serializers";

const uuidSchema = z.string().uuid();
const patchBodySchema = z.object({
  status: appointmentStatusEnum,
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json({ error: "ID de turno inválido" }, { status: 400 });
    }

    const body = await req.json();
    const parsed = patchBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Estado inválido", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    if (!isDatabaseConfigured || !db) {
      return NextResponse.json({
        mode: "localstorage",
        message: "Sin DATABASE_URL: actualizado en LocalStorage.",
      });
    }

    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(appointments)
        .where(eq(appointments.id, id))
        .limit(1);

      if (!existing) {
        return null;
      }

      const [updated] = await tx
        .update(appointments)
        .set({ status: parsed.data.status })
        .where(eq(appointments.id, id))
        .returning();

      let createdMovement = null;

      if (
        parsed.data.status === "completado" &&
        existing.status !== "completado" &&
        Number(existing.priceArs) > 0
      ) {
        const [alreadyRecorded] = await tx
          .select({ id: cashMovements.id })
          .from(cashMovements)
          .where(eq(cashMovements.appointmentId, existing.id))
          .limit(1);

        if (!alreadyRecorded) {
          const [clientRow, serviceRow] = await Promise.all([
            existing.clientId
              ? tx
                  .select({ fullName: clients.fullName })
                  .from(clients)
                  .where(eq(clients.id, existing.clientId))
                  .limit(1)
              : Promise.resolve([]),
            existing.serviceId
              ? tx
                  .select({ name: services.name })
                  .from(services)
                  .where(eq(services.id, existing.serviceId))
                  .limit(1)
              : Promise.resolve([]),
          ]);

          const clientName = clientRow[0]?.fullName ?? "Cliente";
          const serviceName = serviceRow[0]?.name ?? "Servicio";

          const [movement] = await tx
            .insert(cashMovements)
            .values({
              type: "ingreso",
              amountArs: existing.priceArs,
              paymentMethod: existing.paymentMethod,
              description: `Turno: ${clientName} - ${serviceName}`,
              appointmentId: existing.id,
            })
            .returning();

          createdMovement = movement;
        }
      }

      return { updated, createdMovement };
    });

    if (!result) {
      return NextResponse.json(
        { error: "Turno no encontrado" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      mode: "postgres",
      data: {
        appointment: serializeAppointment(result.updated),
        cashMovement: result.createdMovement
          ? serializeCashMovement(result.createdMovement)
          : null,
      },
    });
  } catch (error) {
    console.error("PATCH /api/appointments/[id] error:", error);
    return NextResponse.json(
      { error: "Error interno al actualizar el turno" },
      { status: 500 }
    );
  }
}
