import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, isDatabaseConfigured } from "@/db";
import { barberBlocks } from "@/db/schema";
import { requireStaff } from "@/lib/auth";

const uuidSchema = z.string().uuid();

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

    const [existing] = await db
      .select()
      .from(barberBlocks)
      .where(eq(barberBlocks.id, id))
      .limit(1);

    if (!existing) {
      return NextResponse.json(
        { error: "Bloqueo no encontrado" },
        { status: 404 }
      );
    }

    if (
      auth.staff &&
      auth.staff.role === "barber" &&
      existing.barberId !== auth.staff.barberId
    ) {
      return NextResponse.json(
        { error: "No tenés permiso para eliminar este bloqueo" },
        { status: 403 }
      );
    }

    await db.delete(barberBlocks).where(eq(barberBlocks.id, id));
    return NextResponse.json({ ok: true, id });
  } catch (error) {
    console.error("DELETE /api/blocks/[id] error:", error);
    return NextResponse.json(
      { error: "Error al eliminar bloqueo" },
      { status: 500 }
    );
  }
}
