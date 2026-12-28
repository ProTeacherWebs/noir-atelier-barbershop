import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  BookingForbiddenError,
  BookingNotFoundError,
  BookingValidationError,
} from "@/lib/booking/errors";
import { cancelBooking, type BookingActor } from "@/lib/booking/service";
import { validateTelegramInitData } from "@/lib/telegram/init-data";
import { notifyBookingCancelled } from "@/lib/telegram/notifications";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  publicToken: z.string().optional(),
  reason: z.string().trim().max(300).optional(),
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

    const updated = await cancelBooking({
      bookingId: id,
      reason: parsed.data.reason,
      actor,
    });

    void notifyBookingCancelled(updated.id);

    return NextResponse.json({
      booking: {
        id: updated.id,
        status: updated.status,
        cancelledAt: updated.cancelledAt?.toISOString() ?? null,
        cancelReason: updated.cancelReason,
      },
    });
  } catch (err) {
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

    console.error("POST /api/bookings/[id]/cancel error:", err);
    return NextResponse.json(
      { error: "Не удалось отменить запись" },
      { status: 500 }
    );
  }
}
