import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { handleAuthError, requireAdmin } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

const updateSchema = z.object({
  isPublished: z.boolean().optional(),
  adminReply: z.string().trim().max(1000).nullable().optional(),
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

    const review = await prisma.review.update({
      where: { id },
      data: {
        ...(parsed.data.isPublished !== undefined
          ? { isPublished: parsed.data.isPublished }
          : {}),
        ...(parsed.data.adminReply !== undefined
          ? { adminReply: parsed.data.adminReply || null }
          : {}),
      },
    });
    return NextResponse.json({ review });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("PATCH /api/admin/reviews/[id] error:", err);
    return NextResponse.json({ error: "Не удалось обновить отзыв" }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await params;
    await prisma.review.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("DELETE /api/admin/reviews/[id] error:", err);
    return NextResponse.json({ error: "Не удалось удалить отзыв" }, { status: 500 });
  }
}
