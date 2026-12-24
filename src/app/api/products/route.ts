import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import { products } from "@/db/schema";
import { requireStaff } from "@/lib/auth";
import { productSchema } from "@/lib/validations";
import { serializeProduct } from "@/lib/serializers";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireStaff();
  if (!auth.ok) return auth.response;

  if (!isDatabaseConfigured || !db) {
    return NextResponse.json({ mode: "localstorage", data: [] });
  }

  try {
    const rows = await db
      .select()
      .from(products)
      .orderBy(asc(products.createdAt));
    return NextResponse.json({
      mode: "postgres",
      data: rows.map(serializeProduct),
    });
  } catch (error) {
    console.error("GET /api/products error:", error);
    return NextResponse.json(
      { error: "Error al consultar productos" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const auth = await requireStaff({ adminOnly: true });
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Datos inválidos" },
        { status: 400 }
      );
    }

    if (!isDatabaseConfigured || !db) {
      return NextResponse.json({ mode: "localstorage" });
    }

    const [created] = await db
      .insert(products)
      .values({
        name: parsed.data.name,
        priceArs: String(parsed.data.priceArs),
        stock: parsed.data.stock,
        active: parsed.data.active ?? true,
      })
      .returning();

    return NextResponse.json(
      { mode: "postgres", data: serializeProduct(created) },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/products error:", error);
    return NextResponse.json(
      { error: "Error interno al crear producto" },
      { status: 500 }
    );
  }
}
