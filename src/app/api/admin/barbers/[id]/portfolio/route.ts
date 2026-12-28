import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { handleAuthError, requireAdmin } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

const addImageSchema = z.object({
  imageUrl: z.string().trim().min(1, "Укажите URL изображения"),
  caption: z.string().trim().max(200).optional(),
  sortOrder: z.coerce.number().int().min(0).optional(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id: barberId } = await params;

    const raw: unknown = await request.json().catch(() => null);
    const parsed = addImageSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Некорректные данные" },
        { status: 400 }
      );
    }

    const count = await prisma.barberPortfolioImage.count({ where: { barberId } });
    const image = await prisma.barberPortfolioImage.create({
      data: {
        barberId,
        imageUrl: parsed.data.imageUrl,
        caption: parsed.data.caption || null,
        sortOrder: parsed.data.sortOrder ?? count + 1,
      },
    });

    return NextResponse.json({ image }, { status: 201 });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("POST /api/admin/barbers/[id]/portfolio error:", err);
    return NextResponse.json({ error: "Не удалось добавить фото" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id: barberId } = await params;
    const imageId = request.nextUrl.searchParams.get("imageId");

    if (!imageId) {
      return NextResponse.json({ error: "Требуется imageId" }, { status: 400 });
    }

    await prisma.barberPortfolioImage.deleteMany({
      where: { id: imageId, barberId },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("DELETE /api/admin/barbers/[id]/portfolio error:", err);
    return NextResponse.json({ error: "Не удалось удалить фото" }, { status: 500 });
  }
}
