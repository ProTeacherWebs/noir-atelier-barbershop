import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { handleAuthError, requireBarber } from "@/lib/auth/guards";
import {
  dateStrToDbDate,
  dbDateToDateStr,
  isValidDateStr,
  isValidTimeStr,
} from "@/lib/time";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  type: z.enum(["EXTRA_BREAK", "DAY_OFF", "VACATION", "SICK_LEAVE"]),
  dateFrom: z.string().refine(isValidDateStr, "Формат YYYY-MM-DD"),
  dateTo: z.string().refine(isValidDateStr, "Формат YYYY-MM-DD"),
  startTime: z.string().refine(isValidTimeStr, "Формат HH:mm").nullable().optional(),
  endTime: z.string().refine(isValidTimeStr, "Формат HH:mm").nullable().optional(),
  reason: z.string().trim().max(250).nullable().optional(),
});

export async function GET() {
  try {
    const session = await requireBarber();
    const exceptions = await prisma.scheduleException.findMany({
      where: { barberId: session.barberId },
      orderBy: { dateFrom: "desc" },
    });

    return NextResponse.json({
      exceptions: exceptions.map((ex) => ({
        ...ex,
        dateFrom: dbDateToDateStr(ex.dateFrom),
        dateTo: dbDateToDateStr(ex.dateTo),
      })),
    });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("GET /api/barber/schedule/exceptions error:", err);
    return NextResponse.json(
      { error: "Не удалось загрузить исключения" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireBarber();
    const raw: unknown = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(raw);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Некорректные данные" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.dateTo < d.dateFrom) {
      return NextResponse.json(
        { error: "Дата окончания не может быть раньше даты начала" },
        { status: 400 }
      );
    }

    if (
      d.type === "EXTRA_BREAK" &&
      (!d.startTime || !d.endTime || d.endTime <= d.startTime)
    ) {
      return NextResponse.json(
        { error: "Для перерыва укажите корректный интервал времени" },
        { status: 400 }
      );
    }

    const created = await prisma.scheduleException.create({
      data: {
        barberId: session.barberId,
        dateFrom: dateStrToDbDate(d.dateFrom),
        dateTo: dateStrToDbDate(d.dateTo),
        type: d.type,
        startTime: d.type === "EXTRA_BREAK" ? d.startTime || null : null,
        endTime: d.type === "EXTRA_BREAK" ? d.endTime || null : null,
        reason: d.reason || null,
        createdByRole: "BARBER",
      },
    });

    return NextResponse.json(
      {
        exception: {
          ...created,
          dateFrom: dbDateToDateStr(created.dateFrom),
          dateTo: dbDateToDateStr(created.dateTo),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("POST /api/barber/schedule/exceptions error:", err);
    return NextResponse.json(
      { error: "Не удалось добавить исключение" },
      { status: 500 }
    );
  }
}
