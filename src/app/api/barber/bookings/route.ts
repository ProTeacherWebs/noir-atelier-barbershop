import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import prisma from "@/lib/db";
import { handleAuthError, requireBarber } from "@/lib/auth/guards";
import {
  addDaysToDateStr,
  getTashkentDayBoundsUtc,
  getTashkentTodayStr,
  isValidDateStr,
  utcToTashkentDateStr,
  utcToTashkentTimeStr,
} from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await requireBarber();
    const sp = request.nextUrl.searchParams;
    const range = sp.get("range") ?? "week";
    const fromParam = sp.get("from");
    const toParam = sp.get("to");

    const todayStr = getTashkentTodayStr();
    const where: Prisma.BookingWhereInput = {
      barberId: session.barberId,
    };

    if (fromParam && isValidDateStr(fromParam) && toParam && isValidDateStr(toParam)) {
      where.startsAt = {
        gte: getTashkentDayBoundsUtc(fromParam).startUtc,
        lt: getTashkentDayBoundsUtc(toParam).endUtc,
      };
    } else if (range === "today") {
      const bounds = getTashkentDayBoundsUtc(todayStr);
      where.startsAt = { gte: bounds.startUtc, lt: bounds.endUtc };
    } else if (range === "week") {
      where.startsAt = {
        gte: getTashkentDayBoundsUtc(todayStr).startUtc,
        lt: getTashkentDayBoundsUtc(addDaysToDateStr(todayStr, 6)).endUtc,
      };
    } else if (range === "month") {
      where.startsAt = {
        gte: getTashkentDayBoundsUtc(addDaysToDateStr(todayStr, -14)).startUtc,
        lt: getTashkentDayBoundsUtc(addDaysToDateStr(todayStr, 30)).endUtc,
      };
    }

    const bookings = await prisma.booking.findMany({
      where,
      include: {
        client: { select: { id: true, name: true, phone: true } },
        service: { select: { id: true, name: true } },
      },
      orderBy: { startsAt: "asc" },
      take: 200,
    });

    return NextResponse.json({
      bookings: bookings.map((b) => ({
        id: b.id,
        date: utcToTashkentDateStr(b.startsAt),
        time: utcToTashkentTimeStr(b.startsAt),
        endTime: utcToTashkentTimeStr(b.endsAt),
        status: b.status,
        source: b.source,
        priceUzs: b.priceUzs,
        durationMin: b.durationMin,
        clientComment: b.clientComment,
        client: b.client,
        service: b.service,
      })),
    });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("GET /api/barber/bookings error:", err);
    return NextResponse.json(
      { error: "Не удалось загрузить записи" },
      { status: 500 }
    );
  }
}
