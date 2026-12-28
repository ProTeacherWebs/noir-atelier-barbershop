import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { handleAuthError, requireAdmin } from "@/lib/auth/guards";
import { dbDateToDateStr, isValidTimeStr } from "@/lib/time";

export const dynamic = "force-dynamic";

const daySchema = z.object({
  dayOfWeek: z.coerce.number().int().min(0).max(6),
  isWorking: z.boolean(),
  startTime: z.string().refine(isValidTimeStr, "Формат HH:mm"),
  endTime: z.string().refine(isValidTimeStr, "Формат HH:mm"),
  breakStart: z.string().refine(isValidTimeStr, "Формат HH:mm").nullable().optional(),
  breakEnd: z.string().refine(isValidTimeStr, "Формат HH:mm").nullable().optional(),
});

const putScheduleSchema = z.object({
  barberId: z.string().min(1),
  days: z.array(daySchema).length(7),
});

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    const barberId = request.nextUrl.searchParams.get("barberId");

    const barbers = await prisma.barber.findMany({
      select: { id: true, name: true, grade: true, isActive: true },
      orderBy: { sortOrder: "asc" },
    });

    const targetBarberId = barberId || barbers[0]?.id;
    if (!targetBarberId) {
      return NextResponse.json({
        barbers: [],
        workingHours: [],
        exceptions: [],
      });
    }

    const [workingHours, exceptions] = await Promise.all([
      prisma.workingHours.findMany({
        where: { barberId: targetBarberId },
        orderBy: { dayOfWeek: "asc" },
      }),
      prisma.scheduleException.findMany({
        where: { barberId: targetBarberId },
        orderBy: { dateFrom: "desc" },
      }),
    ]);

    return NextResponse.json({
      barbers,
      barberId: targetBarberId,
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
    console.error("GET /api/admin/schedule error:", err);
    return NextResponse.json({ error: "Ошибка загрузки расписания" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    await requireAdmin();
    const raw: unknown = await request.json().catch(() => null);
    const parsed = putScheduleSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Некорректный график" },
        { status: 400 }
      );
    }

    const { barberId, days } = parsed.data;
    await prisma.$transaction(
      days.map((day) =>
        prisma.workingHours.upsert({
          where: {
            barberId_dayOfWeek: {
              barberId,
              dayOfWeek: day.dayOfWeek,
            },
          },
          update: {
            isWorking: day.isWorking,
            startTime: day.startTime,
            endTime: day.endTime,
            breakStart: day.breakStart || null,
            breakEnd: day.breakEnd || null,
          },
          create: {
            barberId,
            dayOfWeek: day.dayOfWeek,
            isWorking: day.isWorking,
            startTime: day.startTime,
            endTime: day.endTime,
            breakStart: day.breakStart || null,
            breakEnd: day.breakEnd || null,
          },
        })
      )
    );

    const updated = await prisma.workingHours.findMany({
      where: { barberId },
      orderBy: { dayOfWeek: "asc" },
    });

    return NextResponse.json({ workingHours: updated });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("PUT /api/admin/schedule error:", err);
    return NextResponse.json({ error: "Не удалось сохранить график" }, { status: 500 });
  }
}
