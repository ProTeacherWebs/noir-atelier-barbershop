import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { handleAuthError, requireAdmin } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

const categorySchema = z.object({
  name: z.string().trim().min(2, "Укажите название категории"),
  slug: z
    .string()
    .trim()
    .min(2)
    .regex(/^[a-z0-9-]+$/, "Slug: только латиница, цифры и дефис"),
  sortOrder: z.coerce.number().int().min(0).default(0),
});

export async function GET() {
  try {
    await requireAdmin();
    const categories = await prisma.serviceCategory.findMany({
      include: { _count: { select: { services: true } } },
      orderBy: { sortOrder: "asc" },
    });
    return NextResponse.json({ categories });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("GET /api/admin/categories error:", err);
    return NextResponse.json({ error: "Ошибка загрузки категорий" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
    const raw: unknown = await request.json().catch(() => null);
    const parsed = categorySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Некорректные данные" },
        { status: 400 }
      );
    }

    const category = await prisma.serviceCategory.create({ data: parsed.data });
    return NextResponse.json({ category }, { status: 201 });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("POST /api/admin/categories error:", err);
    return NextResponse.json({ error: "Не удалось создать категорию" }, { status: 500 });
  }
}
