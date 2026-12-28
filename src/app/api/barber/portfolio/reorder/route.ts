import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { handleAuthError, requireBarber } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

const reorderSchema = z.object({
  orderedIds: z.array(z.string().min(1)).min(1),
});

export async function PATCH(request: NextRequest) {
  try {
    const session = await requireBarber();
    const raw: unknown = await request.json().catch(() => null);
    const parsed = reorderSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Передайте список orderedIds" },
        { status: 400 }
      );
    }

    const ownImages = await prisma.barberPortfolioImage.findMany({
      where: { barberId: session.barberId },
      select: { id: true },
    });
    const ownSet = new Set(ownImages.map((img) => img.id));

    for (const id of parsed.data.orderedIds) {
      if (!ownSet.has(id)) {
        return NextResponse.json(
          { error: "Нельзя изменять порядок чужих фотографий" },
          { status: 403 }
        );
      }
    }

    await prisma.$transaction(
      parsed.data.orderedIds.map((id, idx) =>
        prisma.barberPortfolioImage.update({
          where: { id },
          data: { sortOrder: idx + 1 },
        })
      )
    );

    const updated = await prisma.barberPortfolioImage.findMany({
      where: { barberId: session.barberId },
      orderBy: { sortOrder: "asc" },
    });

    return NextResponse.json({ images: updated });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("PATCH /api/barber/portfolio/reorder error:", err);
    return NextResponse.json(
      { error: "Не удалось изменить порядок фото" },
      { status: 500 }
    );
  }
}
