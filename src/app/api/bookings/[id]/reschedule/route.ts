import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  isValidDateStr,
  isValidTimeStr,
  utcToTashkentDateStr,
  utcToTashkentTimeStr,
} from "@/lib/time";
import {
  BookingConflictError,
  BookingForbiddenError,
  BookingNotFoundError,
  BookingValidationError,
  ScheduleUnavailableError,
} from "@/lib/booking/errors";
import { rescheduleBooking, type BookingActor } from "@/lib/booking/service";
import { validateTelegramInitData } from "@/lib/telegram/init-data";
import { notifyBookingRescheduled } from "@/lib/telegram/notifications";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  date: z.string().refine(isValidDateStr, "Некорректный формат даты (YYYY-MM-DD)"),
  time: z.string().refine(isValidTimeStr, "Некорректный формат времени (HH:mm)"),
  publicToken: z.string().optional(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const raw: unknown = await request.json().catch(() => null);
    const parsed = bodySchema.safeParse(raw);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Некорректные данные",
          code: "VALIDATION_ERROR",
        },
        { status: 400 }
      );
    }

    let actor: BookingActor | null = null;
    const initDataHeader = request.headers.get("x-telegram-init-data");
    if (initDataHeader) {
      const validation = validateTelegramInitData(initDataHeader);
      if (!validation.ok) {
        return NextResponse.json({ error: validation.error }, { status: 401 });
      }
      actor = {
        type: "TELEGRAM",
        telegramId: validation.user.id,
        telegramChatId: validation.user.id,
      };
    } else if (parsed.data.publicToken) {
      actor = { type: "PUBLIC_TOKEN", publicToken: parsed.data.publicToken };
    }

    if (!actor) {
      return NextResponse.json(
        { error: "Требуется токен записи или Telegram initData" },
        { status: 401 }
      );
    }

    const updated = await rescheduleBooking({
      bookingId: id,
      newDateStr: parsed.data.date,
      newTime: parsed.data.time,
      actor,
    });

    void notifyBookingRescheduled(updated.id);

    return NextResponse.json({
      booking: {
        id: updated.id,
        status: updated.status,
        date: utcToTashkentDateStr(updated.startsAt),
        time: utcToTashkentTimeStr(updated.startsAt),
        startsAt: updated.startsAt.toISOString(),
        endsAt: updated.endsAt.toISOString(),
      },
    });
  } catch (err) {
    if (err instanceof BookingConflictError) {
      return NextResponse.json(
        {
          error: err.message,
          code: err.code,
          availableSlots: err.availableSlots,
        },
        { status: err.status }
      );
    }
    if (err instanceof ScheduleUnavailableError) {
      return NextResponse.json(
        {
          error: err.message,
          code: err.code,
          reasonCode: err.reasonCode,
          availableSlots: err.availableSlots,
        },
        { status: err.status }
      );
    }
    if (
      err instanceof BookingValidationError ||
      err instanceof BookingNotFoundError ||
      err instanceof BookingForbiddenError
    ) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }

    console.error("POST /api/bookings/[id]/reschedule error:", err);
    return NextResponse.json(
      { error: "Не удалось перенести запись" },
      { status: 500 }
    );
  }
}
