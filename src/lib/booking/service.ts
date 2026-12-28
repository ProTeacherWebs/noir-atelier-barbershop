import crypto from "crypto";
import type {
  BookingSource,
  BookingStatus,
  Prisma,
  PrismaClient,
} from "@prisma/client";
import prisma from "@/lib/db";
import { normalizePhone } from "@/lib/format";
import {
  isValidDateStr,
  isValidTimeStr,
  parseTimeToMinutes,
  tashkentDateTimeToUtc,
} from "@/lib/time";
import {
  BookingConflictError,
  BookingForbiddenError,
  BookingNotFoundError,
  BookingValidationError,
  ScheduleUnavailableError,
  isPostgresExclusionViolation,
} from "./errors";
import { getBarberDaySchedule } from "./schedule";
import {
  MIN_BOOKING_LEAD_MIN,
  PAYMENT_TTL_MIN,
  getAvailableSlotsForDate,
  resolveBarberServiceTerms,
} from "./slots";

type DbClient = PrismaClient | Prisma.TransactionClient;

export type BookingActor =
  | { type: "PUBLIC_TOKEN"; publicToken: string }
  | { type: "TELEGRAM"; telegramId?: string; telegramChatId?: string }
  | { type: "ADMIN" };

export interface CreateBookingInput {
  barberId: string;
  serviceId: string;
  dateStr: string;
  time: string;
  clientName: string;
  clientPhone?: string | null;
  comment?: string | null;
  source: BookingSource;
  paymentRequired?: boolean;
  statusOverride?: BookingStatus;
  telegramId?: string | null;
  telegramChatId?: string | null;
  telegramUsername?: string | null;
}

export async function resolveBarberRecord(
  idOrSlug: string,
  db: DbClient = prisma
) {
  return db.barber.findFirst({
    where: {
      isActive: true,
      OR: [{ id: idOrSlug }, { slug: idOrSlug }],
    },
    select: {
      id: true,
      slug: true,
      name: true,
      grade: true,
    },
  });
}

export async function resolveServiceRecord(
  idOrSlug: string,
  db: DbClient = prisma
) {
  return db.service.findFirst({
    where: {
      isActive: true,
      OR: [{ id: idOrSlug }, { slug: idOrSlug }],
    },
    select: {
      id: true,
      slug: true,
      name: true,
      durationMin: true,
      priceUzs: true,
    },
  });
}

/**
 * Автоматически отменяет просроченные неоплаченные PENDING-брони,
 * чтобы они больше не удерживали слоты в календаре.
 */
export async function expireUnpaidBookings(
  barberId?: string,
  now: Date = new Date(),
  db: DbClient = prisma
): Promise<number> {
  const expired = await db.booking.findMany({
    where: {
      status: "PENDING",
      paymentExpiresAt: { lte: now },
      ...(barberId ? { barberId } : {}),
    },
    select: { id: true },
  });

  if (expired.length === 0) return 0;

  const ids = expired.map((b) => b.id);
  await db.booking.updateMany({
    where: { id: { in: ids } },
    data: {
      status: "CANCELLED",
      cancelledAt: now,
      cancelReason: "PAYMENT_TIMEOUT",
    },
  });

  await db.payment.updateMany({
    where: {
      bookingId: { in: ids },
      status: "PENDING",
    },
    data: { status: "EXPIRED" },
  });

  return ids.length;
}

function fitsWorkingWindows(
  startMin: number,
  endMin: number,
  windows: Array<{ startMin: number; endMin: number }>
): boolean {
  return windows.some((w) => startMin >= w.startMin && endMin <= w.endMin);
}

function verifyActorAccess(
  booking: {
    publicToken: string;
    client: { telegramId: string | null; telegramChatId: string | null };
  },
  actor: BookingActor
) {
  if (actor.type === "ADMIN") return;

  if (actor.type === "PUBLIC_TOKEN") {
    if (booking.publicToken !== actor.publicToken) {
      throw new BookingForbiddenError("Недостаточно прав для изменения записи");
    }
    return;
  }

  const tgMatch =
    (actor.telegramId && booking.client.telegramId === actor.telegramId) ||
    (actor.telegramChatId &&
      booking.client.telegramChatId === actor.telegramChatId);

  if (!tgMatch) {
    throw new BookingForbiddenError("Эта запись принадлежит другому пользователю");
  }
}

export async function createBooking(
  input: CreateBookingInput,
  now: Date = new Date()
) {
  if (!isValidDateStr(input.dateStr)) {
    throw new BookingValidationError("Некорректный формат даты (ожидается YYYY-MM-DD)");
  }
  if (!isValidTimeStr(input.time)) {
    throw new BookingValidationError("Некорректный формат времени (ожидается HH:mm)");
  }

  const trimmedName = input.clientName.trim();
  if (trimmedName.length < 2) {
    throw new BookingValidationError("Укажите имя клиента (минимум 2 символа)");
  }

  const normalizedPhone = input.clientPhone?.trim()
    ? normalizePhone(input.clientPhone.trim())
    : null;

  if (input.source === "WEB" && (!normalizedPhone || normalizedPhone.replace(/\D/g, "").length < 9)) {
    throw new BookingValidationError("Укажите корректный номер телефона");
  }

  if (!normalizedPhone && !input.telegramId && !input.telegramChatId) {
    throw new BookingValidationError("Требуется телефон или Telegram-аккаунт клиента");
  }

  try {
    const created = await prisma.$transaction(async (tx) => {
      await expireUnpaidBookings(input.barberId, now, tx);

      const barber = await tx.barber.findFirst({
        where: { id: input.barberId, isActive: true },
        select: {
          id: true,
          slug: true,
          name: true,
          grade: true,
          telegramChatId: true,
          _count: { select: { barberServices: true } },
        },
      });

      if (!barber) {
        throw new BookingNotFoundError("Выбранный мастер не найден или неактивен");
      }

      const terms = await resolveBarberServiceTerms(
        barber.id,
        input.serviceId,
        tx
      );

      if (barber._count.barberServices > 0 && !terms.barberService) {
        throw new BookingValidationError("Выбранный мастер не оказывает эту услугу");
      }

      const startsAt = tashkentDateTimeToUtc(input.dateStr, input.time);
      const endsAt = new Date(startsAt.getTime() + terms.durationMin * 60_000);

      if (
        input.source !== "ADMIN" &&
        startsAt.getTime() < now.getTime() + MIN_BOOKING_LEAD_MIN * 60_000
      ) {
        throw new ScheduleUnavailableError(
          "Нельзя записаться на прошедшее или слишком близкое время (минимум за 30 минут).",
          "OUTSIDE_WORKING_HOURS"
        );
      }

      const schedule = await getBarberDaySchedule(barber.id, input.dateStr, tx);
      if (!schedule.available) {
        throw new ScheduleUnavailableError(
          schedule.reasonText || "Мастер не работает в выбранную дату.",
          schedule.reasonCode || "DAY_OFF"
        );
      }

      const startMin = parseTimeToMinutes(input.time);
      const endMin = startMin + terms.durationMin;
      if (!fitsWorkingWindows(startMin, endMin, schedule.workingWindows)) {
        throw new ScheduleUnavailableError(
          "Выбранное время выходит за пределы рабочего графика или попадает на перерыв мастера.",
          "OUTSIDE_WORKING_HOURS"
        );
      }

      // Найти или создать клиента
      let client =
        (normalizedPhone
          ? await tx.client.findUnique({ where: { phone: normalizedPhone } })
          : null) ??
        (input.telegramId
          ? await tx.client.findUnique({
              where: { telegramId: input.telegramId },
            })
          : null) ??
        (input.telegramChatId
          ? await tx.client.findUnique({
              where: { telegramChatId: input.telegramChatId },
            })
          : null);

      if (!client) {
        client = await tx.client.create({
          data: {
            name: trimmedName,
            phone: normalizedPhone,
            telegramId: input.telegramId ?? null,
            telegramChatId: input.telegramChatId ?? null,
            telegramUsername: input.telegramUsername ?? null,
          },
        });
      } else {
        const updateData: Prisma.ClientUpdateInput = {};
        if (trimmedName && client.name !== trimmedName && input.source === "WEB") {
          updateData.name = trimmedName;
        }
        if (normalizedPhone && !client.phone) {
          updateData.phone = normalizedPhone;
        }
        if (input.telegramId && !client.telegramId) {
          updateData.telegramId = input.telegramId;
        }
        if (input.telegramChatId && !client.telegramChatId) {
          updateData.telegramChatId = input.telegramChatId;
        }
        if (input.telegramUsername && client.telegramUsername !== input.telegramUsername) {
          updateData.telegramUsername = input.telegramUsername;
        }
        if (Object.keys(updateData).length > 0) {
          client = await tx.client.update({
            where: { id: client.id },
            data: updateData,
          });
        }
      }

      const publicToken = crypto.randomBytes(12).toString("hex");
      const paymentRequired = Boolean(input.paymentRequired);
      const status: BookingStatus = paymentRequired
        ? "PENDING"
        : input.statusOverride ?? "CONFIRMED";
      const paymentExpiresAt = paymentRequired
        ? new Date(now.getTime() + PAYMENT_TTL_MIN * 60_000)
        : null;

      const booking = await tx.booking.create({
        data: {
          publicToken,
          barberId: barber.id,
          serviceId: terms.service.id,
          clientId: client.id,
          startsAt,
          endsAt,
          status,
          source: input.source,
          priceUzs: terms.priceUzs,
          durationMin: terms.durationMin,
          clientComment: input.comment?.trim() || null,
          paymentRequired,
          paymentExpiresAt,
        },
        include: {
          barber: {
            select: {
              id: true,
              slug: true,
              name: true,
              grade: true,
              avatarUrl: true,
              telegramChatId: true,
            },
          },
          service: {
            select: {
              id: true,
              slug: true,
              name: true,
              durationMin: true,
              priceUzs: true,
            },
          },
          client: {
            select: {
              id: true,
              name: true,
              phone: true,
              telegramId: true,
              telegramChatId: true,
            },
          },
        },
      });

      if (paymentRequired) {
        await tx.payment.create({
          data: {
            bookingId: booking.id,
            provider: "PAYCOM",
            status: "PENDING",
            amountUzs: terms.priceUzs,
            amountTiyin: terms.priceUzs * 100,
            invoicePayload: `booking:${booking.id}`,
          },
        });
      }

      return booking;
    });

    return created;
  } catch (err) {
    if (isPostgresExclusionViolation(err)) {
      const fresh = await getAvailableSlotsForDate({
        barberId: input.barberId,
        serviceId: input.serviceId,
        dateStr: input.dateStr,
        now,
      });
      throw new BookingConflictError(
        "Выбранное время уже занято. Пожалуйста, выберите другой слот.",
        fresh.slots.map((s) => s.time)
      );
    }

    if (err instanceof ScheduleUnavailableError) {
      const fresh = await getAvailableSlotsForDate({
        barberId: input.barberId,
        serviceId: input.serviceId,
        dateStr: input.dateStr,
        now,
      });
      throw new ScheduleUnavailableError(
        err.message,
        err.reasonCode,
        fresh.slots.map((s) => s.time)
      );
    }

    throw err;
  }
}

export async function rescheduleBooking(params: {
  bookingId: string;
  newDateStr: string;
  newTime: string;
  actor: BookingActor;
  now?: Date;
}) {
  const { bookingId, newDateStr, newTime, actor, now = new Date() } = params;

  if (!isValidDateStr(newDateStr)) {
    throw new BookingValidationError("Некорректный формат даты (ожидается YYYY-MM-DD)");
  }
  if (!isValidTimeStr(newTime)) {
    throw new BookingValidationError("Некорректный формат времени (ожидается HH:mm)");
  }

  const existing = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      client: {
        select: { telegramId: true, telegramChatId: true },
      },
    },
  });

  if (!existing) {
    throw new BookingNotFoundError("Запись не найдена");
  }

  verifyActorAccess(existing, actor);

  if (existing.status !== "PENDING" && existing.status !== "CONFIRMED") {
    throw new BookingValidationError(
      "Можно переносить только активные записи (ожидающие оплаты или подтверждённые)."
    );
  }

  const newStartsAt = tashkentDateTimeToUtc(newDateStr, newTime);
  const newEndsAt = new Date(
    newStartsAt.getTime() + existing.durationMin * 60_000
  );

  if (
    actor.type !== "ADMIN" &&
    newStartsAt.getTime() < now.getTime() + MIN_BOOKING_LEAD_MIN * 60_000
  ) {
    throw new ScheduleUnavailableError(
      "Нельзя перенести запись на прошедшее или слишком близкое время.",
      "OUTSIDE_WORKING_HOURS"
    );
  }

  const schedule = await getBarberDaySchedule(existing.barberId, newDateStr);
  if (!schedule.available) {
    throw new ScheduleUnavailableError(
      schedule.reasonText || "Мастер не работает в выбранную дату.",
      schedule.reasonCode || "DAY_OFF"
    );
  }

  const startMin = parseTimeToMinutes(newTime);
  const endMin = startMin + existing.durationMin;
  if (!fitsWorkingWindows(startMin, endMin, schedule.workingWindows)) {
    const fresh = await getAvailableSlotsForDate({
      barberId: existing.barberId,
      serviceId: existing.serviceId,
      dateStr: newDateStr,
      excludeBookingId: existing.id,
      now,
    });
    throw new ScheduleUnavailableError(
      "Новое время выходит за пределы рабочего графика или попадает на перерыв мастера.",
      "OUTSIDE_WORKING_HOURS",
      fresh.slots.map((s) => s.time)
    );
  }

  try {
    return await prisma.$transaction(async (tx) => {
      await expireUnpaidBookings(existing.barberId, now, tx);

      const updated = await tx.booking.update({
        where: { id: existing.id },
        data: {
          startsAt: newStartsAt,
          endsAt: newEndsAt,
          confirmedByClientAt: null,
        },
        include: {
          barber: {
            select: {
              id: true,
              slug: true,
              name: true,
              grade: true,
              telegramChatId: true,
            },
          },
          service: {
            select: {
              id: true,
              slug: true,
              name: true,
              durationMin: true,
            },
          },
          client: {
            select: {
              id: true,
              name: true,
              phone: true,
              telegramChatId: true,
            },
          },
        },
      });

      // Сбрасываем старые напоминания, чтобы Cron отправил новые для перенесённого времени
      await tx.notificationLog.deleteMany({
        where: {
          bookingId: existing.id,
          type: { in: ["REMINDER_24H", "REMINDER_1H"] },
        },
      });

      return updated;
    });
  } catch (err) {
    if (isPostgresExclusionViolation(err)) {
      const fresh = await getAvailableSlotsForDate({
        barberId: existing.barberId,
        serviceId: existing.serviceId,
        dateStr: newDateStr,
        excludeBookingId: existing.id,
        now,
      });
      throw new BookingConflictError(
        "Выбранное время уже занято. Пожалуйста, выберите другой слот.",
        fresh.slots.map((s) => s.time)
      );
    }
    throw err;
  }
}

export async function cancelBooking(params: {
  bookingId: string;
  reason?: string | null;
  actor: BookingActor;
  now?: Date;
}) {
  const { bookingId, reason, actor, now = new Date() } = params;

  const existing = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      client: {
        select: { telegramId: true, telegramChatId: true },
      },
    },
  });

  if (!existing) {
    throw new BookingNotFoundError("Запись не найдена");
  }

  verifyActorAccess(existing, actor);

  if (existing.status === "CANCELLED") {
    throw new BookingValidationError("Запись уже отменена");
  }
  if (existing.status === "COMPLETED" || existing.status === "NO_SHOW") {
    throw new BookingValidationError("Нельзя отменить завершённую запись");
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.booking.update({
      where: { id: existing.id },
      data: {
        status: "CANCELLED",
        cancelledAt: now,
        cancelReason: reason?.trim() || null,
      },
      include: {
        barber: {
          select: {
            id: true,
            slug: true,
            name: true,
            grade: true,
            telegramChatId: true,
          },
        },
        service: {
          select: { id: true, slug: true, name: true },
        },
        client: {
          select: { id: true, name: true, phone: true, telegramChatId: true },
        },
      },
    });

    await tx.payment.updateMany({
      where: {
        bookingId: existing.id,
        status: "PENDING",
      },
      data: { status: "EXPIRED" },
    });

    return updated;
  });
}
