import { NextRequest, NextResponse } from "next/server";
import { handleAuthError, requireBarber } from "@/lib/auth/guards";
import { getBarberPersonalStats } from "@/lib/analytics/barber";
import {
  addDaysToDateStr,
  getTashkentTodayStr,
  isValidDateStr,
} from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await requireBarber();
    const sp = request.nextUrl.searchParams;
    const todayStr = getTashkentTodayStr();
    const rawFrom = sp.get("from");
    const rawTo = sp.get("to");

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

    const stats = await getBarberPersonalStats({
      barberId: session.barberId,
      fromDateStr,
      toDateStr,
    });

    return NextResponse.json({ stats });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("GET /api/barber/stats error:", err);
    return NextResponse.json(
      { error: "Не удалось загрузить статистику" },
      { status: 500 }
    );
  }
}
