import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, isDatabaseConfigured } from "@/db";
import { products } from "@/db/schema";
import { requireStaff } from "@/lib/auth";
import { productPatchSchema } from "@/lib/validations";
import { serializeProduct } from "@/lib/serializers";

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
    const parsed = productPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Datos inválidos" },
        { status: 400 }
      );
    }

    if (!isDatabaseConfigured || !db) {
      return NextResponse.json({ mode: "localstorage" });
    }

    const updateValues: Partial<typeof products.$inferInsert> = {};
    if (parsed.data.name !== undefined) updateValues.name = parsed.data.name;
    if (parsed.data.priceArs !== undefined)
      updateValues.priceArs = String(parsed.data.priceArs);
    if (parsed.data.stock !== undefined) updateValues.stock = parsed.data.stock;
    if (parsed.data.active !== undefined) updateValues.active = parsed.data.active;

    const [updated] = await db
      .update(products)
      .set(updateValues)
      .where(eq(products.id, id))
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: "Producto no encontrado" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      mode: "postgres",
      data: serializeProduct(updated),
    });
  } catch (error) {
    console.error("PATCH /api/products/[id] error:", error);
    return NextResponse.json(
      { error: "Error al actualizar producto" },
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
      .delete(products)
      .where(eq(products.id, id))
      .returning({ id: products.id });

    if (!deleted) {
      return NextResponse.json(
        { error: "Producto no encontrado" },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, id: deleted.id });
  } catch (error) {
    console.error("DELETE /api/products/[id] error:", error);
    return NextResponse.json(
      { error: "Error al eliminar producto" },
      { status: 500 }
    );
  }
}
