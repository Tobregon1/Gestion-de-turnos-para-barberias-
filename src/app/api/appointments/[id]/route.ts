import { NextResponse } from "next/server";
import { and, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db, isDatabaseConfigured } from "@/db";
import {
  appointments,
  cashMovements,
  clients,
  products,
  services,
} from "@/db/schema";
import { requireStaff } from "@/lib/auth";
import { appointmentPatchSchema } from "@/lib/validations";
import {
  serializeAppointment,
  serializeCashMovement,
  serializeProduct,
} from "@/lib/serializers";

const uuidSchema = z.string().uuid();

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaff();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json(
        { error: "ID de turno inválido" },
        { status: 400 }
      );
    }

    const body = await req.json();
    const parsed = appointmentPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Datos inválidos" },
        { status: 400 }
      );
    }

    if (!isDatabaseConfigured || !db) {
      return NextResponse.json({ mode: "localstorage" });
    }

    const patch = parsed.data;

    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(appointments)
        .where(eq(appointments.id, id))
        .limit(1);

      if (!existing) {
        return null;
      }

      // Si es barbero vinculado, solo puede modificar sus propios turnos
      if (
        auth.staff &&
        auth.staff.role === "barber" &&
        auth.staff.barberId &&
        existing.barberId !== auth.staff.barberId
      ) {
        throw new Error("FORBIDDEN_BARBER");
      }

      const updateValues: Partial<typeof appointments.$inferInsert> = {};
      if (patch.status !== undefined) updateValues.status = patch.status;
      if (patch.barberId !== undefined) updateValues.barberId = patch.barberId;
      if (patch.serviceId !== undefined)
        updateValues.serviceId = patch.serviceId;
      if (patch.appointmentDate !== undefined)
        updateValues.appointmentDate = patch.appointmentDate;
      if (patch.startTime !== undefined)
        updateValues.startTime = patch.startTime;
      if (patch.priceArs !== undefined)
        updateValues.priceArs = String(patch.priceArs);
      if (patch.paymentMethod !== undefined)
        updateValues.paymentMethod = patch.paymentMethod;
      if (patch.notes !== undefined) updateValues.notes = patch.notes || null;

      const createdMovements: (typeof cashMovements.$inferSelect)[] = [];
      const updatedProducts: (typeof products.$inferSelect)[] = [];

      const isCompletingNow =
        patch.status === "completado" && existing.status !== "completado";

      let extrasTotal = 0;
      const extrasLabels: string[] = [];

      if (isCompletingNow && patch.extras && patch.extras.length > 0) {
        const productIds = [...new Set(patch.extras.map((e) => e.productId))];
        const productRows = await tx
          .select()
          .from(products)
          .where(inArray(products.id, productIds));

        const byId = new Map(productRows.map((p) => [p.id, p]));

        for (const item of patch.extras) {
          const prod = byId.get(item.productId);
          if (!prod) continue;
          const lineTotal = Number(prod.priceArs) * item.quantity;
          extrasTotal += lineTotal;
          extrasLabels.push(
            item.quantity > 1 ? `${item.quantity}x ${prod.name}` : prod.name
          );

          const [decProd] = await tx
            .update(products)
            .set({
              stock: sql`GREATEST(0, ${products.stock} - ${item.quantity})`,
            })
            .where(eq(products.id, prod.id))
            .returning();

          if (decProd) updatedProducts.push(decProd);
        }

        if (extrasTotal > 0) {
          updateValues.extrasArs = String(extrasTotal);
          updateValues.extrasSummary = extrasLabels.join(", ");
        }
      }

      const [updated] = await tx
        .update(appointments)
        .set(updateValues)
        .where(eq(appointments.id, id))
        .returning();

      if (isCompletingNow) {
        const effectivePaymentMethod = updated.paymentMethod;
        const effectiveBarberId = updated.barberId;

        const [clientRow, serviceRow, existingTurnoCash] = await Promise.all([
          updated.clientId
            ? tx
                .select({ fullName: clients.fullName })
                .from(clients)
                .where(eq(clients.id, updated.clientId))
                .limit(1)
            : Promise.resolve([]),
          updated.serviceId
            ? tx
                .select({ name: services.name })
                .from(services)
                .where(eq(services.id, updated.serviceId))
                .limit(1)
            : Promise.resolve([]),
          tx
            .select({ id: cashMovements.id })
            .from(cashMovements)
            .where(
              and(
                eq(cashMovements.appointmentId, updated.id),
                eq(cashMovements.category, "turno")
              )
            )
            .limit(1),
        ]);

        const clientName = clientRow[0]?.fullName ?? "Cliente";
        const serviceName = serviceRow[0]?.name ?? "Servicio";

        // Descontar seña ya pagada para no duplicar ingresos en caja
        const paidDeposit =
          updated.depositStatus === "pagado"
            ? Number(updated.depositAmountArs ?? 0)
            : 0;
        const remainingServiceAmount = Math.max(
          0,
          Number(updated.priceArs) - paidDeposit
        );

        if (!existingTurnoCash[0] && remainingServiceAmount > 0) {
          const [svcMovement] = await tx
            .insert(cashMovements)
            .values({
              type: "ingreso",
              category: "turno",
              amountArs: String(remainingServiceAmount),
              paymentMethod: effectivePaymentMethod,
              description:
                paidDeposit > 0
                  ? `Saldo turno: ${clientName} - ${serviceName}`
                  : `Turno: ${clientName} - ${serviceName}`,
              appointmentId: updated.id,
              barberId: effectiveBarberId,
            })
            .returning();
          createdMovements.push(svcMovement);
        }

        if (extrasTotal > 0) {
          const [prodMovement] = await tx
            .insert(cashMovements)
            .values({
              type: "ingreso",
              category: "producto",
              amountArs: String(extrasTotal),
              paymentMethod: effectivePaymentMethod,
              description: `Productos (${clientName}): ${extrasLabels.join(", ")}`,
              appointmentId: updated.id,
              barberId: effectiveBarberId,
            })
            .returning();
          createdMovements.push(prodMovement);
        }
      }

      return { updated, createdMovements, updatedProducts };
    });

    if (!result) {
      return NextResponse.json(
        { error: "Turno no encontrado" },
        { status: 404 }
      );
    }

    const serializedMovements = result.createdMovements.map(
      serializeCashMovement
    );

    return NextResponse.json({
      mode: "postgres",
      data: {
        appointment: serializeAppointment(result.updated),
        cashMovement: serializedMovements[0] ?? null,
        cashMovements: serializedMovements,
        updatedProducts: result.updatedProducts.map(serializeProduct),
      },
    });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === "FORBIDDEN_BARBER") {
      return NextResponse.json(
        { error: "Solo podés modificar tus propios turnos" },
        { status: 403 }
      );
    }
    const pgCode =
      typeof error === "object" && error !== null && "code" in error
        ? String((error as { code?: unknown }).code)
        : "";
    if (pgCode === "23505") {
      return NextResponse.json(
        { error: "Ese barbero ya tiene un turno ocupado en ese horario" },
        { status: 409 }
      );
    }
    console.error("PATCH /api/appointments/[id] error:", error);
    return NextResponse.json(
      { error: "Error interno al actualizar el turno" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaff({ adminOnly: true });
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    if (!isDatabaseConfigured || !db) {
      return NextResponse.json({ mode: "localstorage" });
    }

    const [deleted] = await db
      .delete(appointments)
      .where(eq(appointments.id, id))
      .returning({ id: appointments.id });

    if (!deleted) {
      return NextResponse.json(
        { error: "Turno no encontrado" },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, id: deleted.id });
  } catch (error) {
    console.error("DELETE /api/appointments/[id] error:", error);
    return NextResponse.json(
      { error: "Error al eliminar el turno" },
      { status: 500 }
    );
  }
}
