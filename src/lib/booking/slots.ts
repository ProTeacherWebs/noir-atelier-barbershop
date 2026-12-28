import type { Prisma, PrismaClient } from "@prisma/client";
import prisma from "@/lib/db";
import {
  addDaysToDateStr,
  dateStrToDbDate,
  dbDateToDateStr,
  formatMinutesToTime,
  getDayOfWeekForDateStr,
  getTashkentDayBoundsUtc,
  getTashkentTodayStr,
  tashkentDateTimeToUtc,
} from "@/lib/time";
import { BookingNotFoundError, type ScheduleUnavailableReason } from "./errors";
import {
  computeDaySchedule,
  getBarberDaySchedule,
  subtractIntervals,
  type DayScheduleResult,
  type TimeInterval,
} from "./schedule";

export const SLOT_STEP_MIN = 30;
export const MIN_BOOKING_LEAD_MIN = 30;
export const PAYMENT_TTL_MIN = 15;

type DbClient = PrismaClient | Prisma.TransactionClient;

export interface GeneratedSlot {
  time: string;
  endTime: string;
  startsAtIso: string;
  endsAtIso: string;
}

export interface AvailableSlotsDayResponse {
  date: string;
  available: boolean;
  reasonCode: ScheduleUnavailableReason | null;
  reasonText: string | null;
  durationMin: number;
  priceUzs: number;
  slots: GeneratedSlot[];
}

export interface NextAvailableSlotItem {
  date: string;
  time: string;
  endTime: string;
  startsAtIso: string;
  endsAtIso: string;
}

/**
 * Преобразует UTC-интервал записи в минуты дня Asia/Tashkent [0..1440].
 */
export function bookingToTashkentInterval(
  startsAt: Date,
  endsAt: Date,
  dayStartUtc: Date,
  dayEndUtc: Date
): TimeInterval | null {
  const clampedStart = Math.max(startsAt.getTime(), dayStartUtc.getTime());
  const clampedEnd = Math.min(endsAt.getTime(), dayEndUtc.getTime());
  if (clampedEnd <= clampedStart) return null;

  return {
    startMin: (clampedStart - dayStartUtc.getTime()) / 60_000,
    endMin: (clampedEnd - dayStartUtc.getTime()) / 60_000,
  };
}

/**
 * Чистый генератор слотов из расчётного расписания и занятых интервалов.
 */
export function generateSlotsFromSchedule(params: {
  dateStr: string;
  durationMin: number;
  schedule: DayScheduleResult;
  busyIntervals: TimeInterval[];
  now?: Date;
  stepMin?: number;
  leadMin?: number;
}): GeneratedSlot[] {
  const {
    dateStr,
    durationMin,
    schedule,
    busyIntervals,
    now = new Date(),
    stepMin = SLOT_STEP_MIN,
    leadMin = MIN_BOOKING_LEAD_MIN,
  } = params;

  if (!schedule.available || schedule.workingWindows.length === 0) {
    return [];
  }

  const freeWindows = subtractIntervals(schedule.workingWindows, busyIntervals);
  const minAllowedStartMs = now.getTime() + leadMin * 60_000;
  const slots: GeneratedSlot[] = [];

  for (const win of freeWindows) {
    for (
      let startMin = win.startMin;
      startMin + durationMin <= win.endMin;
      startMin += stepMin
    ) {
      const endMin = startMin + durationMin;
      const time = formatMinutesToTime(startMin);
      const startsAt = tashkentDateTimeToUtc(dateStr, time);

      if (startsAt.getTime() < minAllowedStartMs) {
        continue;
      }

      const endTime = formatMinutesToTime(endMin);
      const endsAt = new Date(startsAt.getTime() + durationMin * 60_000);

      slots.push({
        time,
        endTime,
        startsAtIso: startsAt.toISOString(),
        endsAtIso: endsAt.toISOString(),
      });
    }
  }

  return slots;
}

export async function resolveBarberServiceTerms(
  barberId: string,
  serviceId: string,
  db: DbClient = prisma
) {
  const [service, barberService] = await Promise.all([
    db.service.findFirst({
      where: { id: serviceId, isActive: true },
    }),
    db.barberService.findUnique({
      where: {
        barberId_serviceId: {
          barberId,
          serviceId,
        },
      },
    }),
  ]);

  if (!service) {
    throw new BookingNotFoundError("Выбранная услуга не найдена или недоступна");
  }

  return {
    service,
    barberService,
    durationMin: barberService?.customDurationMin ?? service.durationMin,
    priceUzs: barberService?.customPriceUzs ?? service.priceUzs,
  };
}

export async function getAvailableSlotsForDate(
  params: {
    barberId: string;
    serviceId: string;
    dateStr: string;
    excludeBookingId?: string;
    now?: Date;
  },
  db: DbClient = prisma
): Promise<AvailableSlotsDayResponse> {
  const { barberId, serviceId, dateStr, excludeBookingId, now = new Date() } =
    params;

  const { startUtc: dayStartUtc, endUtc: dayEndUtc } =
    getTashkentDayBoundsUtc(dateStr);

  const [terms, schedule, bookings] = await Promise.all([
    resolveBarberServiceTerms(barberId, serviceId, db),
    getBarberDaySchedule(barberId, dateStr, db),
    db.booking.findMany({
      where: {
        barberId,
        ...(excludeBookingId ? { id: { not: excludeBookingId } } : {}),
        startsAt: { lt: dayEndUtc },
        endsAt: { gt: dayStartUtc },
        OR: [
          { status: "CONFIRMED" },
          {
            status: "PENDING",
            OR: [
              { paymentExpiresAt: null },
              { paymentExpiresAt: { gt: now } },
            ],
          },
        ],
      },
      select: {
        startsAt: true,
        endsAt: true,
      },
    }),
  ]);

  if (!schedule.available) {
    return {
      date: dateStr,
      available: false,
      reasonCode: schedule.reasonCode,
      reasonText: schedule.reasonText,
      durationMin: terms.durationMin,
      priceUzs: terms.priceUzs,
      slots: [],
    };
  }

  const busyIntervals: TimeInterval[] = [];
  for (const bk of bookings) {
    const interval = bookingToTashkentInterval(
      bk.startsAt,
      bk.endsAt,
      dayStartUtc,
      dayEndUtc
    );
    if (interval) busyIntervals.push(interval);
  }

  const slots = generateSlotsFromSchedule({
    dateStr,
    durationMin: terms.durationMin,
    schedule,
    busyIntervals,
    now,
  });

  return {
    date: dateStr,
    available: slots.length > 0,
    reasonCode: null,
    reasonText:
      slots.length === 0 ? "На выбранную дату все слоты заняты" : null,
    durationMin: terms.durationMin,
    priceUzs: terms.priceUzs,
    slots,
  };
}

/**
 * Эффективно находит ближайшие свободные слоты на горизонте `daysAhead` дней
 * за 3 параллельных запроса к БД (без N+1 цикла по дням).
 */
export async function findNextAvailableSlots(
  params: {
    barberId: string;
    serviceId?: string;
    durationMinOverride?: number;
    daysAhead?: number;
    limit?: number;
    now?: Date;
  },
  db: DbClient = prisma
): Promise<{
  firstSlot: NextAvailableSlotItem | null;
  slots: NextAvailableSlotItem[];
}> {
  const {
    barberId,
    serviceId,
    durationMinOverride,
    daysAhead = 14,
    limit = 10,
    now = new Date(),
  } = params;

  let durationMin = durationMinOverride ?? 60;
  if (serviceId) {
    const terms = await resolveBarberServiceTerms(barberId, serviceId, db);
    durationMin = terms.durationMin;
  }

  const todayStr = getTashkentTodayStr(now);
  const lastDateStr = addDaysToDateStr(todayStr, Math.max(0, daysAhead - 1));
  const { startUtc: rangeStartUtc } = getTashkentDayBoundsUtc(todayStr);
  const { endUtc: rangeEndUtc } = getTashkentDayBoundsUtc(lastDateStr);

  const [workingHoursList, exceptions, bookings] = await Promise.all([
    db.workingHours.findMany({
      where: { barberId },
      select: {
        dayOfWeek: true,
        isWorking: true,
        startTime: true,
        endTime: true,
        breakStart: true,
        breakEnd: true,
      },
    }),
    db.scheduleException.findMany({
      where: {
        barberId,
        dateFrom: { lte: dateStrToDbDate(lastDateStr) },
        dateTo: { gte: dateStrToDbDate(todayStr) },
      },
      select: {
        dateFrom: true,
        dateTo: true,
        type: true,
        startTime: true,
        endTime: true,
        reason: true,
      },
    }),
    db.booking.findMany({
      where: {
        barberId,
        startsAt: { lt: rangeEndUtc },
        endsAt: { gt: rangeStartUtc },
        OR: [
          { status: "CONFIRMED" },
          {
            status: "PENDING",
            OR: [
              { paymentExpiresAt: null },
              { paymentExpiresAt: { gt: now } },
            ],
          },
        ],
      },
      select: {
        startsAt: true,
        endsAt: true,
      },
    }),
  ]);

  const whByDay = new Map(workingHoursList.map((wh) => [wh.dayOfWeek, wh]));
  const collected: NextAvailableSlotItem[] = [];

  for (let i = 0; i < daysAhead; i += 1) {
    const dateStr = addDaysToDateStr(todayStr, i);
    const dow = getDayOfWeekForDateStr(dateStr);
    const wh = whByDay.get(dow) ?? null;

    const dayExceptions = exceptions.filter((ex) => {
      const fromStr = dbDateToDateStr(ex.dateFrom);
      const toStr = dbDateToDateStr(ex.dateTo);
      return fromStr <= dateStr && dateStr <= toStr;
    });

    const schedule = computeDaySchedule(wh, dayExceptions);
    if (!schedule.available) continue;

    const { startUtc: dayStartUtc, endUtc: dayEndUtc } =
      getTashkentDayBoundsUtc(dateStr);

    const busyIntervals: TimeInterval[] = [];
    for (const bk of bookings) {
      const interval = bookingToTashkentInterval(
        bk.startsAt,
        bk.endsAt,
        dayStartUtc,
        dayEndUtc
      );
      if (interval) busyIntervals.push(interval);
    }

    const daySlots = generateSlotsFromSchedule({
      dateStr,
      durationMin,
      schedule,
      busyIntervals,
      now,
    });

    for (const slot of daySlots) {
      collected.push({
        date: dateStr,
        time: slot.time,
        endTime: slot.endTime,
        startsAtIso: slot.startsAtIso,
        endsAtIso: slot.endsAtIso,
      });
      if (collected.length >= limit) {
        return {
          firstSlot: collected[0] ?? null,
          slots: collected,
        };
      }
    }
  }

  return {
    firstSlot: collected[0] ?? null,
    slots: collected,
  };
}
