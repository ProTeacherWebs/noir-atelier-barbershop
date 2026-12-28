import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { handleAuthError, requireBarber } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

const statusSchema = z.object({
  status: z.enum(["COMPLETED", "NO_SHOW"]),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireBarber();
    const { id } = await params;

    const raw: unknown = await request.json().catch(() => null);
    const parsed = statusSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Недопустимый статус (ожидается COMPLETED или NO_SHOW)" },
        { status: 400 }
      );
    }

    const existing = await prisma.booking.findFirst({
      where: {
        id,
        barberId: session.barberId,
      },
      select: { id: true, status: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Запись не найдена" }, { status: 404 });
    }

    if (existing.status === "CANCELLED") {
      return NextResponse.json(
        { error: "Нельзя изменить статус отменённой записи" },
        { status: 400 }
      );
    }

    const updated = await prisma.booking.update({
      where: { id: existing.id },
      data: {
        status: parsed.data.status,
        completedAt: parsed.data.status === "COMPLETED" ? new Date() : null,
      },
    });

    return NextResponse.json({ booking: updated });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("PATCH /api/barber/bookings/[id]/status error:", err);
    return NextResponse.json(
      { error: "Не удалось обновить статус записи" },
      { status: 500 }
    );
  }
}
