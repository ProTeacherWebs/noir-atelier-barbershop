import { NextResponse } from "next/server";
import prisma from "@/lib/db";
import { handleAuthError, requireBarber } from "@/lib/auth/guards";
import { dbDateToDateStr } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireBarber();

    const [workingHours, exceptions] = await Promise.all([
      prisma.workingHours.findMany({
        where: { barberId: session.barberId },
        orderBy: { dayOfWeek: "asc" },
      }),
      prisma.scheduleException.findMany({
        where: { barberId: session.barberId },
        orderBy: { dateFrom: "desc" },
      }),
    ]);

    return NextResponse.json({
      workingHours,
      exceptions: exceptions.map((ex) => ({
        ...ex,
        dateFrom: dbDateToDateStr(ex.dateFrom),
        dateTo: dbDateToDateStr(ex.dateTo),
      })),
    });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("GET /api/barber/schedule error:", err);
    return NextResponse.json(
      { error: "Не удалось загрузить график" },
      { status: 500 }
    );
  }
}
