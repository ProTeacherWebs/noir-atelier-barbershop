import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { handleAuthError, requireBarber } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

const updateMeSchema = z.object({
  bio: z.string().trim().max(2000).optional(),
  approach: z.string().trim().max(1000).optional(),
  specialties: z.array(z.string().trim().min(1).max(60)).max(12).optional(),
  avatarUrl: z.string().trim().min(1).max(500).optional(),
});

export async function GET() {
  try {
    const session = await requireBarber();

    const barber = await prisma.barber.findUnique({
      where: { id: session.barberId },
      include: {
        portfolio: { orderBy: { sortOrder: "asc" } },
      },
    });

    if (!barber) {
      return NextResponse.json({ error: "Профиль не найден" }, { status: 404 });
    }

    return NextResponse.json({ barber });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("GET /api/barber/me error:", err);
    return NextResponse.json(
      { error: "Не удалось загрузить профиль" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await requireBarber();
    const raw: unknown = await request.json().catch(() => null);
    const parsed = updateMeSchema.safeParse(raw);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Некорректные данные" },
        { status: 400 }
      );
    }

    const updated = await prisma.barber.update({
      where: { id: session.barberId },
      data: {
        ...(parsed.data.bio !== undefined ? { bio: parsed.data.bio } : {}),
        ...(parsed.data.approach !== undefined
          ? { approach: parsed.data.approach }
          : {}),
        ...(parsed.data.specialties !== undefined
          ? { specialties: parsed.data.specialties }
          : {}),
        ...(parsed.data.avatarUrl !== undefined
          ? { avatarUrl: parsed.data.avatarUrl }
          : {}),
      },
      include: {
        portfolio: { orderBy: { sortOrder: "asc" } },
      },
    });

    return NextResponse.json({ barber: updated });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("PATCH /api/barber/me error:", err);
    return NextResponse.json(
      { error: "Не удалось обновить профиль" },
      { status: 500 }
    );
  }
}
