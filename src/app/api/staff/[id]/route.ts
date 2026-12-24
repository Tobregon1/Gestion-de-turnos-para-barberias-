import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, isDatabaseConfigured } from "@/db";
import { staffProfiles } from "@/db/schema";
import { requireStaff } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { staffPatchSchema } from "@/lib/validations";
import { serializeStaffProfile } from "@/lib/serializers";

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
    const parsed = staffPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Datos inválidos" },
        { status: 400 }
      );
    }

    if (!isDatabaseConfigured || !db) {
      return NextResponse.json({ mode: "localstorage" });
    }

    const updateValues: Partial<typeof staffProfiles.$inferInsert> = {};
    if (parsed.data.role !== undefined) updateValues.role = parsed.data.role;
    if (parsed.data.barberId !== undefined)
      updateValues.barberId = parsed.data.barberId;
    if (parsed.data.active !== undefined) updateValues.active = parsed.data.active;
    if (parsed.data.fullName !== undefined)
      updateValues.fullName = parsed.data.fullName;
    if (parsed.data.password !== undefined) {
      updateValues.passwordHash = hashPassword(parsed.data.password);
    }

    const [updated] = await db
      .update(staffProfiles)
      .set(updateValues)
      .where(eq(staffProfiles.id, id))
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: "Usuario no encontrado" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      mode: "postgres",
      data: serializeStaffProfile(updated),
    });
  } catch (error) {
    console.error("PATCH /api/staff/[id] error:", error);
    return NextResponse.json(
      { error: "Error al actualizar usuario" },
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

    if (auth.staff && auth.staff.id === id) {
      return NextResponse.json(
        { error: "No podés eliminar tu propia cuenta de administrador" },
        { status: 400 }
      );
    }

    if (!isDatabaseConfigured || !db) {
      return NextResponse.json({ mode: "localstorage" });
    }

    const [deleted] = await db
      .delete(staffProfiles)
      .where(eq(staffProfiles.id, id))
      .returning({ id: staffProfiles.id });

    if (!deleted) {
      return NextResponse.json(
        { error: "Usuario no encontrado" },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, id: deleted.id });
  } catch (error) {
    console.error("DELETE /api/staff/[id] error:", error);
    return NextResponse.json(
      { error: "Error al eliminar usuario" },
      { status: 500 }
    );
  }
}
