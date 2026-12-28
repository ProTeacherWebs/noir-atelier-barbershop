import { NextRequest, NextResponse } from "next/server";
import type { BookingSource, BookingStatus, Prisma } from "@prisma/client";
import { z } from "zod";
import prisma from "@/lib/db";
import { handleAuthError, requireAdmin } from "@/lib/auth/guards";
import {
  getTashkentDayBoundsUtc,
  isValidDateStr,
  isValidTimeStr,
  utcToTashkentDateStr,
  utcToTashkentTimeStr,
} from "@/lib/time";
import {
  BookingConflictError,
  BookingNotFoundError,
  BookingValidationError,
  ScheduleUnavailableError,
} from "@/lib/booking/errors";
import { createBooking } from "@/lib/booking/service";
import { notifyBookingCreated } from "@/lib/telegram/notifications";

export const dynamic = "force-dynamic";

const createManualSchema = z.object({
  barberId: z.string().min(1),
  serviceId: z.string().min(1),
  date: z.string().refine(isValidDateStr, "Формат YYYY-MM-DD"),
  time: z.string().refine(isValidTimeStr, "Формат HH:mm"),
  clientName: z.string().trim().min(2),
  clientPhone: z.string().trim().min(9),
  comment: z.string().trim().max(500).optional(),
});

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    const sp = request.nextUrl.searchParams;
    const from = sp.get("from");
    const to = sp.get("to");
    const barberId = sp.get("barberId");
    const status = sp.get("status") as BookingStatus | null;
    const source = sp.get("source") as BookingSource | null;
    const q = sp.get("q")?.trim();

    const where: Prisma.BookingWhereInput = {};
    if (from && isValidDateStr(from)) {
      where.startsAt = {
        ...(where.startsAt as Prisma.DateTimeFilter | undefined),
        gte: getTashkentDayBoundsUtc(from).startUtc,
      };
    }
    if (to && isValidDateStr(to)) {
      where.startsAt = {
        ...(where.startsAt as Prisma.DateTimeFilter | undefined),
        lt: getTashkentDayBoundsUtc(to).endUtc,
      };
    }
    if (barberId) where.barberId = barberId;
    if (
      status &&
      ["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"].includes(
        status
      )
    ) {
      where.status = status;
    }
    if (
      source &&
      ["WEB", "TELEGRAM_MINI_APP", "TELEGRAM_AI_BOT", "ADMIN"].includes(source)
    ) {
      where.source = source;
    }
    if (q) {
      where.client = {
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { phone: { contains: q, mode: "insensitive" } },
        ],
      };
    }

    const [bookings, barbers, services] = await Promise.all([
      prisma.booking.findMany({
        where,
        include: {
          barber: { select: { id: true, name: true, grade: true } },
          service: { select: { id: true, name: true } },
          client: { select: { id: true, name: true, phone: true } },
        },
        orderBy: { startsAt: "desc" },
        take: 200,
      }),
      prisma.barber.findMany({
        where: { isActive: true },
        select: { id: true, name: true, grade: true },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.service.findMany({
        where: { isActive: true },
        select: { id: true, name: true, durationMin: true, priceUzs: true },
        orderBy: { sortOrder: "asc" },
      }),
    ]);

    return NextResponse.json({
      bookings: bookings.map((b) => ({
        id: b.id,
        publicToken: b.publicToken,
        date: utcToTashkentDateStr(b.startsAt),
        time: utcToTashkentTimeStr(b.startsAt),
        endTime: utcToTashkentTimeStr(b.endsAt),
        status: b.status,
        source: b.source,
        priceUzs: b.priceUzs,
        durationMin: b.durationMin,
        clientComment: b.clientComment,
        barber: b.barber,
        service: b.service,
        client: b.client,
      })),
      barbers,
      services,
    });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("GET /api/admin/bookings error:", err);
    return NextResponse.json({ error: "Ошибка загрузки записей" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
    const raw: unknown = await request.json().catch(() => null);
    const parsed = createManualSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Некорректные данные" },
        { status: 400 }
      );
    }

    const booking = await createBooking({
      barberId: parsed.data.barberId,
      serviceId: parsed.data.serviceId,
      dateStr: parsed.data.date,
      time: parsed.data.time,
      clientName: parsed.data.clientName,
      clientPhone: parsed.data.clientPhone,
      comment: parsed.data.comment,
      source: "ADMIN",
    });

    void notifyBookingCreated(booking.id);

    return NextResponse.json({ booking }, { status: 201 });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    if (
      err instanceof BookingConflictError ||
      err instanceof ScheduleUnavailableError
    ) {
      return NextResponse.json(
        { error: err.message, availableSlots: err.availableSlots },
        { status: 409 }
      );
    }
    if (err instanceof BookingValidationError || err instanceof BookingNotFoundError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("POST /api/admin/bookings error:", err);
    return NextResponse.json({ error: "Не удалось создать запись" }, { status: 500 });
  }
}
