import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { handleAuthError, requireAdmin } from "@/lib/auth/guards";
import { getAdminAnalytics } from "@/lib/analytics/admin";
import {
  addDaysToDateStr,
  getTashkentTodayStr,
  isValidDateStr,
} from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    const sp = request.nextUrl.searchParams;
    const todayStr = getTashkentTodayStr();
    const rawFrom = sp.get("from");
    const rawTo = sp.get("to");
    const barberId = sp.get("barberId") || null;

    const toDateStr = rawTo && isValidDateStr(rawTo) ? rawTo : todayStr;
    const fromDateStr =
      rawFrom && isValidDateStr(rawFrom)
        ? rawFrom
        : addDaysToDateStr(toDateStr, -29);

    if (fromDateStr > toDateStr) {
      return NextResponse.json(
        { error: "Дата начала не может быть позже даты окончания" },
        { status: 400 }
      );
    }

    const [analytics, barbers] = await Promise.all([
      getAdminAnalytics({ fromDateStr, toDateStr, barberId }),
      prisma.barber.findMany({
        select: { id: true, name: true, grade: true },
        orderBy: { sortOrder: "asc" },
      }),
    ]);

    return NextResponse.json({ analytics, barbers });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("GET /api/admin/analytics error:", err);
    return NextResponse.json(
      { error: "Не удалось рассчитать аналитику" },
      { status: 500 }
    );
  }
}
