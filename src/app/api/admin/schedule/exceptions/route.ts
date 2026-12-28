import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { handleAuthError, requireAdmin } from "@/lib/auth/guards";
import {
  dateStrToDbDate,
  dbDateToDateStr,
  isValidDateStr,
  isValidTimeStr,
} from "@/lib/time";

export const dynamic = "force-dynamic";

const createExceptionSchema = z.object({
  barberId: z.string().min(1),
  dateFrom: z.string().refine(isValidDateStr, "Формат YYYY-MM-DD"),
  dateTo: z.string().refine(isValidDateStr, "Формат YYYY-MM-DD"),
  type: z.enum([
    "DAY_OFF",
    "VACATION",
    "SICK_LEAVE",
    "CUSTOM_HOURS",
    "EXTRA_BREAK",
  ]),
  startTime: z.string().refine(isValidTimeStr, "Формат HH:mm").nullable().optional(),
  endTime: z.string().refine(isValidTimeStr, "Формат HH:mm").nullable().optional(),
  reason: z.string().trim().max(250).nullable().optional(),
});

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    const barberId = request.nextUrl.searchParams.get("barberId");

    const exceptions = await prisma.scheduleException.findMany({
      where: barberId ? { barberId } : undefined,
      include: { barber: { select: { id: true, name: true } } },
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
    console.error("GET /api/admin/schedule/exceptions error:", err);
    return NextResponse.json({ error: "Ошибка загрузки исключений" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
    const raw: unknown = await request.json().catch(() => null);
    const parsed = createExceptionSchema.safeParse(raw);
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
      (d.type === "CUSTOM_HOURS" || d.type === "EXTRA_BREAK") &&
      (!d.startTime || !d.endTime || d.endTime <= d.startTime)
    ) {
      return NextResponse.json(
        { error: "Для этого типа исключения укажите корректный интервал времени" },
        { status: 400 }
      );
    }

    const created = await prisma.scheduleException.create({
      data: {
        barberId: d.barberId,
        dateFrom: dateStrToDbDate(d.dateFrom),
        dateTo: dateStrToDbDate(d.dateTo),
        type: d.type,
        startTime: d.startTime || null,
        endTime: d.endTime || null,
        reason: d.reason || null,
        createdByRole: "ADMIN",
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
    console.error("POST /api/admin/schedule/exceptions error:", err);
    return NextResponse.json({ error: "Не удалось создать исключение" }, { status: 500 });
  }
}
