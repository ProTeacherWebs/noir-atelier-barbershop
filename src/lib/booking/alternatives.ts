import type { Prisma, PrismaClient } from "@prisma/client";
import prisma from "@/lib/db";
import {
  addDaysToDateStr,
  formatDateRuShort,
  getTashkentTodayStr,
  parseTimeToMinutes,
} from "@/lib/time";
import { getAvailableSlotsForDate } from "./slots";

type DbClient = PrismaClient | Prisma.TransactionClient;

export interface BookingAlternatives {
  otherTimesSameDay: string[];
  otherDaysSameBarber: Array<{
    date: string;
    dateLabel: string;
    firstTime: string;
    slotsCount: number;
  }>;
  otherBarbersSameTime: Array<{
    barberId: string;
    barberSlug: string;
    barberName: string;
    grade: string;
    time: string;
    priceUzs: number;
  }>;
}

export async function findBookingAlternatives(
  params: {
    barberId: string;
    serviceId: string;
    dateStr: string;
    preferredTime?: string;
    now?: Date;
  },
  db: DbClient = prisma
): Promise<BookingAlternatives> {
  const { barberId, serviceId, dateStr, preferredTime, now = new Date() } =
    params;

  const preferredMin = preferredTime ? parseTimeToMinutes(preferredTime) : null;

  // 1. Другое свободное время в этот же день у этого же барбера
  const sameDay = await getAvailableSlotsForDate(
    { barberId, serviceId, dateStr, now },
    db
  );
  const sameDayTimes = sameDay.slots.map((slot) => slot.time);
  const otherTimesSameDay =
    preferredMin !== null
      ? [...sameDayTimes]
          .sort(
            (a, b) =>
              Math.abs(parseTimeToMinutes(a) - preferredMin) -
              Math.abs(parseTimeToMinutes(b) - preferredMin)
          )
          .slice(0, 6)
          .sort((a, b) => parseTimeToMinutes(a) - parseTimeToMinutes(b))
      : sameDayTimes.slice(0, 6);

  // 2. Другие ближайшие дни у этого же барбера (горизонт 14 дней)
  const todayStr = getTashkentTodayStr(now);
  const otherDaysSameBarber: BookingAlternatives["otherDaysSameBarber"] = [];
  for (let i = 0; i < 14 && otherDaysSameBarber.length < 4; i += 1) {
    const candidateDate = addDaysToDateStr(todayStr, i);
    if (candidateDate === dateStr) continue;

    const dayRes = await getAvailableSlotsForDate(
      { barberId, serviceId, dateStr: candidateDate, now },
      db
    );
    if (dayRes.slots.length > 0) {
      otherDaysSameBarber.push({
        date: candidateDate,
        dateLabel: formatDateRuShort(candidateDate),
        firstTime: dayRes.slots[0].time,
        slotsCount: dayRes.slots.length,
      });
    }
  }

  // 3. Другие активные мастера, оказывающие эту услугу на желаемое время (±60 мин)
  const otherBarbers = await db.barber.findMany({
    where: {
      isActive: true,
      id: { not: barberId },
      barberServices: {
        some: { serviceId },
      },
    },
    select: {
      id: true,
      slug: true,
      name: true,
      grade: true,
    },
    orderBy: { sortOrder: "asc" },
  });

  const otherBarbersSameTime: BookingAlternatives["otherBarbersSameTime"] = [];
  for (const alt of otherBarbers) {
    const res = await getAvailableSlotsForDate(
      { barberId: alt.id, serviceId, dateStr, now },
      db
    );
    if (res.slots.length === 0) continue;

    let chosenTime: string | null = null;
    if (preferredMin !== null) {
      const exact = res.slots.find((s) => s.time === preferredTime);
      if (exact) {
        chosenTime = exact.time;
      } else {
        const closest = [...res.slots].sort(
          (a, b) =>
            Math.abs(parseTimeToMinutes(a.time) - preferredMin) -
            Math.abs(parseTimeToMinutes(b.time) - preferredMin)
        )[0];
        if (
          closest &&
          Math.abs(parseTimeToMinutes(closest.time) - preferredMin) <= 60
        ) {
          chosenTime = closest.time;
        }
      }
    } else {
      chosenTime = res.slots[0].time;
    }

    if (chosenTime) {
      otherBarbersSameTime.push({
        barberId: alt.id,
        barberSlug: alt.slug,
        barberName: alt.name,
        grade: alt.grade,
        time: chosenTime,
        priceUzs: res.priceUzs,
      });
    }
  }

  return {
    otherTimesSameDay,
    otherDaysSameBarber,
    otherBarbersSameTime,
  };
}
