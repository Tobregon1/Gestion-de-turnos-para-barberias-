import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import { appointments, cashMovements, clients, services } from "@/db/schema";
import {
  fetchMercadoPagoPayment,
  isMercadoPagoConfigured,
} from "@/lib/mercadopago";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!isMercadoPagoConfigured() || !isDatabaseConfigured || !db) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  try {
    const url = new URL(req.url);
    const body = await req.json().catch(() => ({}));

    const topic = body.type || body.topic || url.searchParams.get("topic") || url.searchParams.get("type");
    const paymentId =
      body.data?.id ||
      url.searchParams.get("data.id") ||
      url.searchParams.get("id");

    if (topic !== "payment" || !paymentId) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    const payment = await fetchMercadoPagoPayment(String(paymentId));
    if (!payment || payment.status !== "approved" || !payment.externalReference) {
      return NextResponse.json({ ok: true, status: payment?.status ?? "unknown" });
    }

    const appointmentId = payment.externalReference;

    await db.transaction(async (tx) => {
      const [appt] = await tx
        .select()
        .from(appointments)
        .where(eq(appointments.id, appointmentId))
        .limit(1);

      if (!appt) return;
      if (appt.depositStatus === "pagado" && appt.mpPaymentId === payment.id) {
        return;
      }

      const nextStatus =
        appt.status === "pendiente" ? "confirmado" : appt.status;

      await tx
        .update(appointments)
        .set({
          depositStatus: "pagado",
          mpPaymentId: payment.id,
          status: nextStatus,
        })
        .where(eq(appointments.id, appt.id));

      const [existingDepositMovement] = await tx
        .select({ id: cashMovements.id })
        .from(cashMovements)
        .where(
          and(
            eq(cashMovements.appointmentId, appt.id),
            eq(cashMovements.category, "sena")
          )
        )
        .limit(1);

      if (!existingDepositMovement && payment.transactionAmount > 0) {
        const [clientRow, serviceRow] = await Promise.all([
          appt.clientId
            ? tx
                .select({ fullName: clients.fullName })
                .from(clients)
                .where(eq(clients.id, appt.clientId))
                .limit(1)
            : Promise.resolve([]),
          appt.serviceId
            ? tx
                .select({ name: services.name })
                .from(services)
                .where(eq(services.id, appt.serviceId))
                .limit(1)
            : Promise.resolve([]),
        ]);

        await tx.insert(cashMovements).values({
          type: "ingreso",
          category: "sena",
          amountArs: String(payment.transactionAmount),
          paymentMethod: "mercado_pago",
          description: `Seña MP: ${clientRow[0]?.fullName ?? "Cliente"} - ${serviceRow[0]?.name ?? "Servicio"}`,
          appointmentId: appt.id,
          barberId: appt.barberId,
        });
      }
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("POST /api/webhooks/mercadopago error:", error);
    return NextResponse.json({ error: "Webhook error" }, { status: 500 });
  }
}
