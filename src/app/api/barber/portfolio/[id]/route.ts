import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { handleAuthError, requireBarber } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  caption: z.string().trim().max(200).nullable(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireBarber();
    const { id } = await params;

    const raw: unknown = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Некорректная подпись" },
        { status: 400 }
      );
    }

    const updated = await prisma.barberPortfolioImage.updateMany({
      where: { id, barberId: session.barberId },
      data: { caption: parsed.data.caption || null },
    });

    if (updated.count === 0) {
      return NextResponse.json({ error: "Фото не найдено" }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("PATCH /api/barber/portfolio/[id] error:", err);
    return NextResponse.json(
      { error: "Не удалось обновить подпись" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireBarber();
    const { id } = await params;

    const deleted = await prisma.barberPortfolioImage.deleteMany({
      where: { id, barberId: session.barberId },
    });

    if (deleted.count === 0) {
      return NextResponse.json({ error: "Фото не найдено" }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("DELETE /api/barber/portfolio/[id] error:", err);
    return NextResponse.json(
      { error: "Не удалось удалить фото" },
      { status: 500 }
    );
  }
}
