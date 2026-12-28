import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { handleAuthError, requireBarber } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

const createImageSchema = z.object({
  imageUrl: z.string().trim().min(1, "Укажите URL изображения"),
  caption: z.string().trim().max(200).optional(),
});

export async function GET() {
  try {
    const session = await requireBarber();
    const images = await prisma.barberPortfolioImage.findMany({
      where: { barberId: session.barberId },
      orderBy: { sortOrder: "asc" },
    });
    return NextResponse.json({ images });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("GET /api/barber/portfolio error:", err);
    return NextResponse.json(
      { error: "Не удалось загрузить портфолио" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireBarber();
    const raw: unknown = await request.json().catch(() => null);
    const parsed = createImageSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Некорректные данные" },
        { status: 400 }
      );
    }

    const agg = await prisma.barberPortfolioImage.aggregate({
      where: { barberId: session.barberId },
      _max: { sortOrder: true },
    });

    const image = await prisma.barberPortfolioImage.create({
      data: {
        barberId: session.barberId,
        imageUrl: parsed.data.imageUrl,
        caption: parsed.data.caption || null,
        sortOrder: (agg._max.sortOrder ?? 0) + 1,
      },
    });

    return NextResponse.json({ image }, { status: 201 });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("POST /api/barber/portfolio error:", err);
    return NextResponse.json(
      { error: "Не удалось добавить фото" },
      { status: 500 }
    );
  }
}
