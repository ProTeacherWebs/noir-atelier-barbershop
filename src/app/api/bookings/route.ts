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
  BookingNotFoundError,
  BookingValidationError,
  ScheduleUnavailableError,
} from "@/lib/booking/errors";
import {
  createBooking,
  resolveBarberRecord,
  resolveServiceRecord,
} from "@/lib/booking/service";
import { validateTelegramInitData } from "@/lib/telegram/init-data";
import { notifyBookingCreated } from "@/lib/telegram/notifications";

export const dynamic = "force-dynamic";

const createBookingSchema = z.object({
  barberId: z.string().min(1, "Выберите мастера"),
  serviceId: z.string().min(1, "Выберите услугу"),
  date: z.string().refine(isValidDateStr, "Некорректный формат даты (YYYY-MM-DD)"),
  time: z.string().refine(isValidTimeStr, "Некорректный формат времени (HH:mm)"),
  clientName: z.string().trim().min(2, "Укажите имя (минимум 2 символа)").max(100),
  clientPhone: z.string().trim().max(32).optional(),
  comment: z.string().trim().max(500).optional(),
  source: z
    .enum(["WEB", "TELEGRAM_MINI_APP", "TELEGRAM_AI_BOT", "ADMIN"])
    .default("WEB"),
});

export async function POST(request: NextRequest) {
  try {
    const initDataHeader = request.headers.get("x-telegram-init-data");
    let tgUser: {
      id: string;
      username?: string;
      fullName: string;
    } | null = null;

    if (initDataHeader) {
      const validation = validateTelegramInitData(initDataHeader);
      if (!validation.ok) {
        return NextResponse.json(
          { error: validation.error, code: "INVALID_INIT_DATA" },
          { status: 401 }
        );
      }
      tgUser = validation.user;
    }

    const body: unknown = await request.json().catch(() => null);
    const parsed = createBookingSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Проверьте корректность данных",
          code: "VALIDATION_ERROR",
        },
        { status: 400 }
      );
    }

    const isTelegramMiniApp = parsed.data.source === "TELEGRAM_MINI_APP";
    if (!isTelegramMiniApp && (!parsed.data.clientPhone || parsed.data.clientPhone.replace(/\D/g, "").length < 9)) {
      return NextResponse.json(
        {
          error: "Введите корректный номер телефона",
          code: "VALIDATION_ERROR",
        },
        { status: 400 }
      );
    }

    const [barber, service] = await Promise.all([
      resolveBarberRecord(parsed.data.barberId),
      resolveServiceRecord(parsed.data.serviceId),
    ]);

    if (!barber) {
      return NextResponse.json({ error: "Мастер не найден" }, { status: 404 });
    }
    if (!service) {
      return NextResponse.json({ error: "Услуга не найдена" }, { status: 404 });
    }

    const booking = await createBooking({
      barberId: barber.id,
      serviceId: service.id,
      dateStr: parsed.data.date,
      time: parsed.data.time,
      clientName: parsed.data.clientName || tgUser?.fullName || "Гость",
      clientPhone: parsed.data.clientPhone || null,
      comment: parsed.data.comment,
      source: parsed.data.source,
      telegramId: tgUser?.id ?? null,
      telegramChatId: tgUser?.id ?? null,
      telegramUsername: tgUser?.username ?? null,
    });

    void notifyBookingCreated(booking.id);

    const botUsername =
      process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || "noir_atelier_bot";
    const telegramDeepLink = `https://t.me/${botUsername}?start=booking_${booking.publicToken}`;

    return NextResponse.json(
      {
        booking: {
          id: booking.id,
          code: `NA-${booking.publicToken.slice(0, 4).toUpperCase()}`,
          publicToken: booking.publicToken,
          status: booking.status,
          source: booking.source,
          date: utcToTashkentDateStr(booking.startsAt),
          time: utcToTashkentTimeStr(booking.startsAt),
          startsAt: booking.startsAt.toISOString(),
          endsAt: booking.endsAt.toISOString(),
          durationMin: booking.durationMin,
          priceUzs: booking.priceUzs,
          clientComment: booking.clientComment,
          barber: {
            id: booking.barber.id,
            slug: booking.barber.slug,
            name: booking.barber.name,
            grade: booking.barber.grade,
          },
          service: {
            id: booking.service.id,
            slug: booking.service.slug,
            name: booking.service.name,
          },
          client: {
            name: booking.client.name,
            phone: booking.client.phone,
          },
        },
        telegramDeepLink,
      },
      { status: 201 }
    );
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

    if (err instanceof BookingValidationError || err instanceof BookingNotFoundError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }

    console.error("POST /api/bookings error:", err);
    return NextResponse.json(
      { error: "Не удалось создать запись. Попробуйте позже." },
      { status: 500 }
    );
  }
}
