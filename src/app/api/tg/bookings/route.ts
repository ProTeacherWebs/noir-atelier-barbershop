import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { validateTelegramInitData } from "@/lib/telegram/init-data";
import { utcToTashkentDateStr, utcToTashkentTimeStr } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const initData = request.headers.get("x-telegram-init-data") ?? "";
    const validation = validateTelegramInitData(initData);
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 401 });
    }

    const tgId = validation.user.id;
    const bookings = await prisma.booking.findMany({
      where: {
        client: {
          OR: [{ telegramId: tgId }, { telegramChatId: tgId }],
        },
      },
      include: {
        barber: { select: { id: true, name: true, grade: true, slug: true } },
        service: { select: { id: true, name: true, durationMin: true } },
      },
      orderBy: { startsAt: "desc" },
      take: 30,
    });

    return NextResponse.json({
      bookings: bookings.map((b) => ({
        id: b.id,
        date: utcToTashkentDateStr(b.startsAt),
        time: utcToTashkentTimeStr(b.startsAt),
        endTime: utcToTashkentTimeStr(b.endsAt),
        status: b.status,
        priceUzs: b.priceUzs,
        durationMin: b.durationMin,
        barber: b.barber,
        service: b.service,
      })),
    });
  } catch (err) {
    console.error("GET /api/tg/bookings error:", err);
    return NextResponse.json(
      { error: "Не удалось загрузить ваши записи" },
      { status: 500 }
    );
  }
}
