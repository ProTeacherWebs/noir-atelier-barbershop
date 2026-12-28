import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { handleAuthError, requireAdmin } from "@/lib/auth/guards";
import { isValidDateStr, isValidTimeStr } from "@/lib/time";
import {
  BookingConflictError,
  BookingNotFoundError,
  BookingValidationError,
  ScheduleUnavailableError,
} from "@/lib/booking/errors";
import { cancelBooking, rescheduleBooking } from "@/lib/booking/service";
import {
  notifyBookingCancelled,
  notifyBookingRescheduled,
} from "@/lib/telegram/notifications";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  action: z.enum(["STATUS", "CANCEL", "RESCHEDULE"]),
  status: z.enum(["CONFIRMED", "COMPLETED", "NO_SHOW"]).optional(),
  reason: z.string().trim().max(300).optional(),
  date: z.string().refine(isValidDateStr).optional(),
  time: z.string().refine(isValidTimeStr).optional(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await params;
    const raw: unknown = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Некорректные данные" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.action === "CANCEL") {
      const booking = await cancelBooking({
        bookingId: id,
        reason: d.reason,
        actor: { type: "ADMIN" },
      });
      void notifyBookingCancelled(booking.id);
      return NextResponse.json({ booking });
    }

    if (d.action === "RESCHEDULE") {
      if (!d.date || !d.time) {
        return NextResponse.json(
          { error: "Для переноса укажите дату и время" },
          { status: 400 }
        );
      }
      const booking = await rescheduleBooking({
        bookingId: id,
        newDateStr: d.date,
        newTime: d.time,
        actor: { type: "ADMIN" },
      });
      void notifyBookingRescheduled(booking.id);
      return NextResponse.json({ booking });
    }

    if (!d.status) {
      return NextResponse.json({ error: "Укажите новый статус" }, { status: 400 });
    }

    const booking = await prisma.booking.update({
      where: { id },
      data: {
        status: d.status,
        completedAt: d.status === "COMPLETED" ? new Date() : null,
      },
    });
    return NextResponse.json({ booking });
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
    console.error("PATCH /api/admin/bookings/[id] error:", err);
    return NextResponse.json({ error: "Не удалось обновить запись" }, { status: 500 });
  }
}
