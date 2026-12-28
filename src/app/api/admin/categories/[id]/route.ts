import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { handleAuthError, requireAdmin } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

const updateSchema = z.object({
  name: z.string().trim().min(2).optional(),
  slug: z
    .string()
    .trim()
    .min(2)
    .regex(/^[a-z0-9-]+$/)
    .optional(),
  sortOrder: z.coerce.number().int().min(0).optional(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await params;
    const raw: unknown = await request.json().catch(() => null);
    const parsed = updateSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Некорректные данные" },
        { status: 400 }
      );
    }

    const category = await prisma.serviceCategory.update({
      where: { id },
      data: parsed.data,
    });
    return NextResponse.json({ category });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("PATCH /api/admin/categories/[id] error:", err);
    return NextResponse.json({ error: "Не удалось обновить категорию" }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await params;

    const servicesCount = await prisma.service.count({ where: { categoryId: id } });
    if (servicesCount > 0) {
      return NextResponse.json(
        { error: "Сначала удалите или перенесите услуги из этой категории" },
        { status: 400 }
      );
    }

    await prisma.serviceCategory.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("DELETE /api/admin/categories/[id] error:", err);
    return NextResponse.json({ error: "Не удалось удалить категорию" }, { status: 500 });
  }
}
