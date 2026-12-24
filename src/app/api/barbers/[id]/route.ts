import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, isDatabaseConfigured } from "@/db";
import { barbers } from "@/db/schema";
import { requireStaff } from "@/lib/auth";
import { barberPatchSchema } from "@/lib/validations";
import { serializeBarber } from "@/lib/serializers";

const uuidSchema = z.string().uuid();

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaff({ adminOnly: true });
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    const body = await req.json();
    const parsed = barberPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Datos inválidos" },
        { status: 400 }
      );
    }

    if (!isDatabaseConfigured || !db) {
      return NextResponse.json({ mode: "localstorage" });
    }

    const updateValues: Partial<typeof barbers.$inferInsert> = {};
    if (parsed.data.name !== undefined) updateValues.name = parsed.data.name;
    if (parsed.data.specialty !== undefined)
      updateValues.specialty = parsed.data.specialty;
    if (parsed.data.phone !== undefined)
      updateValues.phone = parsed.data.phone || null;
    if (parsed.data.commissionPct !== undefined)
      updateValues.commissionPct = parsed.data.commissionPct;
    if (parsed.data.active !== undefined) updateValues.active = parsed.data.active;

    const [updated] = await db
      .update(barbers)
      .set(updateValues)
      .where(eq(barbers.id, id))
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: "Barbero no encontrado" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      mode: "postgres",
      data: serializeBarber(updated),
    });
  } catch (error) {
    console.error("PATCH /api/barbers/[id] error:", error);
    return NextResponse.json(
      { error: "Error al actualizar barbero" },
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
      .delete(barbers)
      .where(eq(barbers.id, id))
      .returning({ id: barbers.id });

    if (!deleted) {
      return NextResponse.json(
        { error: "Barbero no encontrado" },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, id: deleted.id });
  } catch (error) {
    console.error("DELETE /api/barbers/[id] error:", error);
    return NextResponse.json(
      { error: "Error al eliminar barbero" },
      { status: 500 }
    );
  }
}
