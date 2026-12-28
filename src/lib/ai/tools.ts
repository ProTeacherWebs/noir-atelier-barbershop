import prisma from "@/lib/db";
import {
  BookingConflictError,
  BookingNotFoundError,
  BookingValidationError,
  ScheduleUnavailableError,
} from "@/lib/booking/errors";
import {
  findBookingAlternatives,
  type BookingAlternatives,
} from "@/lib/booking/alternatives";
import {
  createBooking,
  expireUnpaidBookings,
  resolveBarberRecord,
  resolveServiceRecord,
} from "@/lib/booking/service";
import { getAvailableSlotsForDate } from "@/lib/booking/slots";
import { formatUzs } from "@/lib/format";
import {
  isValidDateStr,
  isValidTimeStr,
  utcToTashkentDateStr,
  utcToTashkentTimeStr,
} from "@/lib/time";
import type { AiToolDefinition } from "./client";

export interface DraftAltBarber {
  barberId: string;
  barberName: string;
  time: string;
  priceUzs: number;
}

export interface DraftBookingData {
  barberId?: string;
  serviceId?: string;
  date?: string;
  time?: string;
  pendingBookingId?: string;
  altBarbers?: DraftAltBarber[];
}

export interface CreatedPendingBookingSummary {
  id: string;
  barberId: string;
  serviceId: string;
  barberName: string;
  serviceName: string;
  date: string;
  time: string;
  priceUzs: number;
  durationMin: number;
  paymentExpiresAtIso: string | null;
}

export interface AiToolContext {
  telegramId: string;
  telegramChatId: string;
  telegramUsername?: string;
  clientName: string;
  capturedDraft?: DraftBookingData;
  capturedAlternatives?: BookingAlternatives;
  createdPendingBooking?: CreatedPendingBookingSummary;
}

export const AI_TOOLS: AiToolDefinition[] = [
  {
    type: "function",
    function: {
      name: "get_services",
      description:
        "Возвращает список всех активных услуг барбершопа NOIR ATELIER с категориями, ценами в UZS и длительностью.",
      parameters: {
        type: "object",
        properties: {},
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_barbers",
      description:
        "Возвращает список активных мастеров (барберов). Можно передать serviceId, чтобы получить только тех, кто оказывает выбранную услугу.",
      parameters: {
        type: "object",
        properties: {
          serviceId: {
            type: "string",
            description: "Необязательный ID или slug услуги для фильтрации мастеров.",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "check_availability",
      description:
        "Проверяет свободные слоты у выбранного барбера на указанную дату (YYYY-MM-DD) и опционально на конкретное время (HH:mm). Если время занято или у мастера выходной/отпуск/больничный, автоматически возвращает альтернативы.",
      parameters: {
        type: "object",
        properties: {
          barberId: {
            type: "string",
            description: "ID или slug мастера.",
          },
          serviceId: {
            type: "string",
            description: "ID или slug услуги.",
          },
          date: {
            type: "string",
            description: "Дата в формате YYYY-MM-DD (часовой пояс Asia/Tashkent).",
          },
          time: {
            type: "string",
            description: "Желаемое время в формате HH:mm (необязательно).",
          },
        },
        required: ["barberId", "serviceId", "date"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "find_alternatives",
      description:
        "Находит альтернативы для записи: другое свободное время в этот день, ближайшие другие дни у этого мастера и других свободных мастеров на желаемое время.",
      parameters: {
        type: "object",
        properties: {
          barberId: {
            type: "string",
            description: "ID или slug мастера.",
          },
          serviceId: {
            type: "string",
            description: "ID или slug услуги.",
          },
          date: {
            type: "string",
            description: "Дата в формате YYYY-MM-DD.",
          },
          time: {
            type: "string",
            description: "Желаемое время в формате HH:mm (необязательно).",
          },
        },
        required: ["barberId", "serviceId", "date"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_pending_booking_for_payment",
      description:
        "Создаёт предварительную запись (PENDING) с удержанием слота на 15 минут для оплаты через Paycom. Вызывать ТОЛЬКО когда клиент явно подтвердил мастера, услугу, дату и время.",
      parameters: {
        type: "object",
        properties: {
          barberId: {
            type: "string",
            description: "ID или slug мастера.",
          },
          serviceId: {
            type: "string",
            description: "ID или slug услуги.",
          },
          date: {
            type: "string",
            description: "Дата в формате YYYY-MM-DD.",
          },
          time: {
            type: "string",
            description: "Время начала в формате HH:mm.",
          },
          clientName: {
            type: "string",
            description: "Имя клиента (если пользователь указал его в диалоге).",
          },
        },
        required: ["barberId", "serviceId", "date", "time"],
      },
    },
  },
];

function parseToolArgs(argsJson: string): Record<string, unknown> {
  if (!argsJson.trim()) return {};
  try {
    const parsed: unknown = JSON.parse(argsJson);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return {};
  } catch {
    return {};
  }
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : undefined;
}

function buildAltBarbersList(alternatives: BookingAlternatives): DraftAltBarber[] {
  return alternatives.otherBarbersSameTime.slice(0, 3).map((item) => ({
    barberId: item.barberId,
    barberName: item.barberName,
    time: item.time,
    priceUzs: item.priceUzs,
  }));
}

export async function executeAiTool(
  name: string,
  argsJson: string,
  ctx: AiToolContext
): Promise<string> {
  const args = parseToolArgs(argsJson);

  try {
    if (name === "get_services") {
      const services = await prisma.service.findMany({
        where: { isActive: true },
        include: { category: { select: { name: true, sortOrder: true } } },
        orderBy: [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }],
      });

      return JSON.stringify({
        services: services.map((s) => ({
          id: s.id,
          slug: s.slug,
          name: s.name,
          category: s.category.name,
          durationMin: s.durationMin,
          priceUzs: s.priceUzs,
          priceFormatted: formatUzs(s.priceUzs),
          description: s.description,
        })),
      });
    }

    if (name === "get_barbers") {
      const serviceKey = asOptionalString(args.serviceId);
      let resolvedServiceId: string | undefined;

      if (serviceKey) {
        const svc = await resolveServiceRecord(serviceKey);
        if (!svc) {
          return JSON.stringify({
            error: "Услуга не найдена. Вызовите get_services для получения актуального списка.",
          });
        }
        resolvedServiceId = svc.id;
      }

      const barbers = await prisma.barber.findMany({
        where: {
          isActive: true,
          ...(resolvedServiceId
            ? { barberServices: { some: { serviceId: resolvedServiceId } } }
            : {}),
        },
        select: {
          id: true,
          slug: true,
          name: true,
          grade: true,
          experienceYears: true,
          specialties: true,
          barberServices: resolvedServiceId
            ? {
                where: { serviceId: resolvedServiceId },
                select: { customPriceUzs: true, customDurationMin: true },
              }
            : false,
        },
        orderBy: { sortOrder: "asc" },
      });

      return JSON.stringify({
        barbers: barbers.map((b) => {
          const override = Array.isArray(b.barberServices)
            ? b.barberServices[0]
            : undefined;
          return {
            id: b.id,
            slug: b.slug,
            name: b.name,
            grade: b.grade,
            experienceYears: b.experienceYears,
            specialties: b.specialties,
            ...(override?.customPriceUzs
              ? { customPriceUzs: override.customPriceUzs }
              : {}),
            ...(override?.customDurationMin
              ? { customDurationMin: override.customDurationMin }
              : {}),
          };
        }),
      });
    }

    if (name === "check_availability") {
      const barberKey = asOptionalString(args.barberId);
      const serviceKey = asOptionalString(args.serviceId);
      const dateStr = asOptionalString(args.date);
      const timeStr = asOptionalString(args.time);

      if (!barberKey || !serviceKey || !dateStr || !isValidDateStr(dateStr)) {
        return JSON.stringify({
          error: "Передайте корректные barberId, serviceId и date (YYYY-MM-DD).",
        });
      }
      if (timeStr && !isValidTimeStr(timeStr)) {
        return JSON.stringify({
          error: "Некорректный формат time (ожидается HH:mm).",
        });
      }

      await expireUnpaidBookings();

      const [barber, service] = await Promise.all([
        resolveBarberRecord(barberKey),
        resolveServiceRecord(serviceKey),
      ]);

      if (!barber) {
        return JSON.stringify({
          error: "Мастер не найден. Вызовите get_barbers.",
        });
      }
      if (!service) {
        return JSON.stringify({
          error: "Услуга не найдена. Вызовите get_services.",
        });
      }

      const dayRes = await getAvailableSlotsForDate({
        barberId: barber.id,
        serviceId: service.id,
        dateStr,
      });

      const slotTimes = dayRes.slots.map((s) => s.time);
      const requestedTimeAvailable = timeStr
        ? slotTimes.includes(timeStr)
        : undefined;

      ctx.capturedDraft = {
        ...ctx.capturedDraft,
        barberId: barber.id,
        serviceId: service.id,
        date: dateStr,
        ...(timeStr ? { time: timeStr } : {}),
      };

      if (!dayRes.available || (timeStr && !requestedTimeAvailable)) {
        const alternatives = await findBookingAlternatives({
          barberId: barber.id,
          serviceId: service.id,
          dateStr,
          preferredTime: timeStr,
        });
        ctx.capturedAlternatives = alternatives;
        ctx.capturedDraft.altBarbers = buildAltBarbersList(alternatives);

        return JSON.stringify({
          barber: { id: barber.id, name: barber.name, grade: barber.grade },
          service: {
            id: service.id,
            name: service.name,
            durationMin: dayRes.durationMin,
            priceUzs: dayRes.priceUzs,
          },
          date: dateStr,
          requestedTime: timeStr ?? null,
          dayAvailable: dayRes.available,
          requestedTimeAvailable: requestedTimeAvailable ?? false,
          reasonCode: dayRes.reasonCode,
          reasonText:
            dayRes.reasonText ||
            (timeStr
              ? `Время ${timeStr} уже занято или недоступно.`
              : "На выбранную дату нет свободных слотов."),
          availableSlots: slotTimes,
          alternatives,
        });
      }

      return JSON.stringify({
        barber: { id: barber.id, name: barber.name, grade: barber.grade },
        service: {
          id: service.id,
          name: service.name,
          durationMin: dayRes.durationMin,
          priceUzs: dayRes.priceUzs,
          priceFormatted: formatUzs(dayRes.priceUzs),
        },
        date: dateStr,
        requestedTime: timeStr ?? null,
        dayAvailable: true,
        requestedTimeAvailable: requestedTimeAvailable ?? null,
        availableSlots: slotTimes,
      });
    }

    if (name === "find_alternatives") {
      const barberKey = asOptionalString(args.barberId);
      const serviceKey = asOptionalString(args.serviceId);
      const dateStr = asOptionalString(args.date);
      const timeStr = asOptionalString(args.time);

      if (!barberKey || !serviceKey || !dateStr || !isValidDateStr(dateStr)) {
        return JSON.stringify({
          error: "Передайте корректные barberId, serviceId и date (YYYY-MM-DD).",
        });
      }
      if (timeStr && !isValidTimeStr(timeStr)) {
        return JSON.stringify({
          error: "Некорректный формат time (ожидается HH:mm).",
        });
      }

      await expireUnpaidBookings();

      const [barber, service] = await Promise.all([
        resolveBarberRecord(barberKey),
        resolveServiceRecord(serviceKey),
      ]);

      if (!barber || !service) {
        return JSON.stringify({
          error: "Мастер или услуга не найдены.",
        });
      }

      const alternatives = await findBookingAlternatives({
        barberId: barber.id,
        serviceId: service.id,
        dateStr,
        preferredTime: timeStr,
      });

      ctx.capturedAlternatives = alternatives;
      ctx.capturedDraft = {
        ...ctx.capturedDraft,
        barberId: barber.id,
        serviceId: service.id,
        date: dateStr,
        ...(timeStr ? { time: timeStr } : {}),
        altBarbers: buildAltBarbersList(alternatives),
      };

      return JSON.stringify({
        barber: { id: barber.id, name: barber.name },
        service: { id: service.id, name: service.name },
        date: dateStr,
        preferredTime: timeStr ?? null,
        alternatives,
        note: "Пользователю автоматически будут показаны inline-кнопки с этими вариантами.",
      });
    }

    if (name === "create_pending_booking_for_payment") {
      const barberKey = asOptionalString(args.barberId);
      const serviceKey = asOptionalString(args.serviceId);
      const dateStr = asOptionalString(args.date);
      const timeStr = asOptionalString(args.time);
      const requestedName = asOptionalString(args.clientName);

      if (
        !barberKey ||
        !serviceKey ||
        !dateStr ||
        !isValidDateStr(dateStr) ||
        !timeStr ||
        !isValidTimeStr(timeStr)
      ) {
        return JSON.stringify({
          error:
            "Передайте корректные barberId, serviceId, date (YYYY-MM-DD) и time (HH:mm).",
        });
      }

      await expireUnpaidBookings();

      const [barber, service] = await Promise.all([
        resolveBarberRecord(barberKey),
        resolveServiceRecord(serviceKey),
      ]);

      if (!barber || !service) {
        return JSON.stringify({
          error: "Мастер или услуга не найдены.",
        });
      }

      try {
        const booking = await createBooking({
          barberId: barber.id,
          serviceId: service.id,
          dateStr,
          time: timeStr,
          clientName: requestedName || ctx.clientName || "Гость Telegram",
          source: "TELEGRAM_AI_BOT",
          paymentRequired: true,
          telegramId: ctx.telegramId,
          telegramChatId: ctx.telegramChatId,
          telegramUsername: ctx.telegramUsername ?? null,
        });

        const bkDate = utcToTashkentDateStr(booking.startsAt);
        const bkTime = utcToTashkentTimeStr(booking.startsAt);

        ctx.createdPendingBooking = {
          id: booking.id,
          barberId: booking.barber.id,
          serviceId: booking.service.id,
          barberName: booking.barber.name,
          serviceName: booking.service.name,
          date: bkDate,
          time: bkTime,
          priceUzs: booking.priceUzs,
          durationMin: booking.durationMin,
          paymentExpiresAtIso: booking.paymentExpiresAt?.toISOString() ?? null,
        };

        ctx.capturedDraft = {
          barberId: booking.barber.id,
          serviceId: booking.service.id,
          date: bkDate,
          time: bkTime,
          pendingBookingId: booking.id,
        };

        return JSON.stringify({
          created: true,
          bookingId: booking.id,
          status: booking.status,
          barberName: booking.barber.name,
          serviceName: booking.service.name,
          date: bkDate,
          time: bkTime,
          priceUzs: booking.priceUzs,
          priceFormatted: formatUzs(booking.priceUzs),
          paymentHoldMinutes: 15,
          note: "Пользователю автоматически будет показана кнопка «Оплатить через Paycom».",
        });
      } catch (err) {
        if (
          err instanceof BookingConflictError ||
          err instanceof ScheduleUnavailableError
        ) {
          const alternatives = await findBookingAlternatives({
            barberId: barber.id,
            serviceId: service.id,
            dateStr,
            preferredTime: timeStr,
          });
          ctx.capturedAlternatives = alternatives;
          ctx.capturedDraft = {
            barberId: barber.id,
            serviceId: service.id,
            date: dateStr,
            time: timeStr,
            altBarbers: buildAltBarbersList(alternatives),
          };
          return JSON.stringify({
            created: false,
            error: err.message,
            alternatives,
            note: "Пользователю будут показаны inline-кнопки с альтернативами.",
          });
        }
        if (
          err instanceof BookingValidationError ||
          err instanceof BookingNotFoundError
        ) {
          return JSON.stringify({
            created: false,
            error: err.message,
          });
        }
        throw err;
      }
    }

    return JSON.stringify({ error: `Неизвестный инструмент: ${name}` });
  } catch (err) {
    console.error(`AI tool "${name}" failed:`, err);
    return JSON.stringify({
      error:
        err instanceof Error ? err.message : "Внутренняя ошибка инструмента",
    });
  }
}
