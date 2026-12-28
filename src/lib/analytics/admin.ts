import prisma from "@/lib/db";
import { computeDaySchedule } from "@/lib/booking/schedule";
import {
  addDaysToDateStr,
  dateStrToDbDate,
  dbDateToDateStr,
  formatDateRuShort,
  getDayOfWeekForDateStr,
  getTashkentDayBoundsUtc,
  utcToTashkentDateStr,
  utcToTashkentTimeStr,
} from "@/lib/time";

const HEATMAP_HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22];
const WEEKDAYS_MON_FIRST: Array<{ jsDay: number; label: string }> = [
  { jsDay: 1, label: "Пн" },
  { jsDay: 2, label: "Вт" },
  { jsDay: 3, label: "Ср" },
  { jsDay: 4, label: "Чт" },
  { jsDay: 5, label: "Пт" },
  { jsDay: 6, label: "Сб" },
  { jsDay: 0, label: "Вс" },
];

export interface AdminAnalyticsResult {
  range: { from: string; to: string; barberId: string | null };
  summary: {
    totalBookings: number;
    completedCount: number;
    confirmedCount: number;
    pendingCount: number;
    cancelledCount: number;
    noShowCount: number;
    cancelRatePct: number;
    noShowRatePct: number;
    actualRevenueUzs: number;
    projectedRevenueUzs: number;
    averageUtilizationPct: number;
    uniqueClientsCount: number;
    returningClientsCount: number;
    retentionRatePct: number;
  };
  dailySeries: Array<{
    date: string;
    label: string;
    bookings: number;
    actualRevenueUzs: number;
    projectedRevenueUzs: number;
  }>;
  popularServices: Array<{
    serviceId: string;
    name: string;
    count: number;
    revenueUzs: number;
  }>;
  barberUtilization: Array<{
    barberId: string;
    name: string;
    grade: string;
    bookingsCount: number;
    completedRevenueUzs: number;
    bookedMinutes: number;
    availableWorkingMinutes: number;
    utilizationPct: number;
  }>;
  heatmap: {
    hours: number[];
    days: Array<{
      dayIndex: number;
      label: string;
      cells: Array<{ hour: number; count: number }>;
    }>;
    maxCount: number;
  };
}

function listDatesInRange(fromDateStr: string, toDateStr: string): string[] {
  const dates: string[] = [];
  let cursor = fromDateStr;
  for (let i = 0; i < 366; i += 1) {
    dates.push(cursor);
    if (cursor === toDateStr) break;
    cursor = addDaysToDateStr(cursor, 1);
  }
  return dates;
}

function roundPct(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return Number(((numerator / denominator) * 100).toFixed(1));
}

export async function getAdminAnalytics(params: {
  fromDateStr: string;
  toDateStr: string;
  barberId?: string | null;
}): Promise<AdminAnalyticsResult> {
  const { fromDateStr, toDateStr, barberId = null } = params;
  const dates = listDatesInRange(fromDateStr, toDateStr);
  const { startUtc: rangeStartUtc } = getTashkentDayBoundsUtc(fromDateStr);
  const { endUtc: rangeEndUtc } = getTashkentDayBoundsUtc(toDateStr);

  const [barbers, bookings] = await Promise.all([
    prisma.barber.findMany({
      where: {
        ...(barberId ? { id: barberId } : {}),
      },
      include: {
        workingHours: true,
        exceptions: {
          where: {
            dateFrom: { lte: dateStrToDbDate(toDateStr) },
            dateTo: { gte: dateStrToDbDate(fromDateStr) },
          },
        },
      },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.booking.findMany({
      where: {
        startsAt: { gte: rangeStartUtc, lt: rangeEndUtc },
        ...(barberId ? { barberId } : {}),
      },
      select: {
        id: true,
        barberId: true,
        serviceId: true,
        clientId: true,
        startsAt: true,
        durationMin: true,
        priceUzs: true,
        status: true,
        service: { select: { name: true } },
      },
    }),
  ]);

  let completedCount = 0;
  let confirmedCount = 0;
  let pendingCount = 0;
  let cancelledCount = 0;
  let noShowCount = 0;
  let actualRevenueUzs = 0;
  let projectedRevenueUzs = 0;

  const dailyMap = new Map<
    string,
    {
      bookings: number;
      actualRevenueUzs: number;
      projectedRevenueUzs: number;
    }
  >();
  for (const d of dates) {
    dailyMap.set(d, {
      bookings: 0,
      actualRevenueUzs: 0,
      projectedRevenueUzs: 0,
    });
  }

  const serviceMap = new Map<
    string,
    { serviceId: string; name: string; count: number; revenueUzs: number }
  >();
  const barberBookedMinMap = new Map<string, number>();
  const barberBookingsCountMap = new Map<string, number>();
  const barberCompletedRevenueMap = new Map<string, number>();
  const periodClientIds = new Set<string>();

  const heatmapCounts = new Map<string, number>();
  let maxHeat = 0;

  for (const bk of bookings) {
    const dayStr = utcToTashkentDateStr(bk.startsAt);
    const daily = dailyMap.get(dayStr);
    if (daily) {
      daily.bookings += 1;
    }

    if (bk.status === "COMPLETED") {
      completedCount += 1;
      actualRevenueUzs += bk.priceUzs;
      if (daily) daily.actualRevenueUzs += bk.priceUzs;
      barberCompletedRevenueMap.set(
        bk.barberId,
        (barberCompletedRevenueMap.get(bk.barberId) ?? 0) + bk.priceUzs
      );
    } else if (bk.status === "CONFIRMED") {
      confirmedCount += 1;
      projectedRevenueUzs += bk.priceUzs;
      if (daily) daily.projectedRevenueUzs += bk.priceUzs;
    } else if (bk.status === "PENDING") {
      pendingCount += 1;
    } else if (bk.status === "CANCELLED") {
      cancelledCount += 1;
    } else if (bk.status === "NO_SHOW") {
      noShowCount += 1;
    }

    if (bk.status === "COMPLETED" || bk.status === "CONFIRMED") {
      periodClientIds.add(bk.clientId);

      const srv = serviceMap.get(bk.serviceId) ?? {
        serviceId: bk.serviceId,
        name: bk.service.name,
        count: 0,
        revenueUzs: 0,
      };
      srv.count += 1;
      srv.revenueUzs += bk.priceUzs;
      serviceMap.set(bk.serviceId, srv);

      barberBookedMinMap.set(
        bk.barberId,
        (barberBookedMinMap.get(bk.barberId) ?? 0) + bk.durationMin
      );
      barberBookingsCountMap.set(
        bk.barberId,
        (barberBookingsCountMap.get(bk.barberId) ?? 0) + 1
      );

      const jsDay = getDayOfWeekForDateStr(dayStr);
      const hour = Number(utcToTashkentTimeStr(bk.startsAt).split(":")[0] ?? "12");
      if (HEATMAP_HOURS.includes(hour)) {
        const key = `${jsDay}:${hour}`;
        const nextCount = (heatmapCounts.get(key) ?? 0) + 1;
        heatmapCounts.set(key, nextCount);
        if (nextCount > maxHeat) maxHeat = nextCount;
      }
    }
  }

  // Возвращаемость клиентов (>= 2 визитов за всю историю со статусом COMPLETED или CONFIRMED)
  let returningClientsCount = 0;
  if (periodClientIds.size > 0) {
    const clientHistoryCounts = await prisma.booking.groupBy({
      by: ["clientId"],
      where: {
        clientId: { in: Array.from(periodClientIds) },
        status: { in: ["COMPLETED", "CONFIRMED"] },
        ...(barberId ? { barberId } : {}),
      },
      _count: { _all: true },
    });

    returningClientsCount = clientHistoryCounts.filter(
      (row) => row._count._all >= 2
    ).length;
  }

  // Загрузка барберов (% от реально доступного рабочего времени по графику и исключениям)
  let totalBookedMin = 0;
  let totalAvailableMin = 0;

  const barberUtilization = barbers.map((barber) => {
    const whByDay = new Map(barber.workingHours.map((wh) => [wh.dayOfWeek, wh]));
    let availableWorkingMinutes = 0;

    for (const dateStr of dates) {
      const dow = getDayOfWeekForDateStr(dateStr);
      const wh = whByDay.get(dow) ?? null;
      const dayExceptions = barber.exceptions.filter((ex) => {
        const fromS = dbDateToDateStr(ex.dateFrom);
        const toS = dbDateToDateStr(ex.dateTo);
        return fromS <= dateStr && dateStr <= toS;
      });
      const schedule = computeDaySchedule(wh, dayExceptions);
      if (schedule.available) {
        for (const win of schedule.workingWindows) {
          availableWorkingMinutes += Math.max(0, win.endMin - win.startMin);
        }
      }
    }

    const bookedMinutes = barberBookedMinMap.get(barber.id) ?? 0;
    totalBookedMin += bookedMinutes;
    totalAvailableMin += availableWorkingMinutes;

    return {
      barberId: barber.id,
      name: barber.name,
      grade: barber.grade,
      bookingsCount: barberBookingsCountMap.get(barber.id) ?? 0,
      completedRevenueUzs: barberCompletedRevenueMap.get(barber.id) ?? 0,
      bookedMinutes,
      availableWorkingMinutes,
      utilizationPct: roundPct(bookedMinutes, availableWorkingMinutes),
    };
  });

  const totalBookings = bookings.length;
  const popularServices = Array.from(serviceMap.values())
    .sort((a, b) => b.count - a.count || b.revenueUzs - a.revenueUzs)
    .slice(0, 8);

  const dailySeries = dates.map((date) => {
    const d = dailyMap.get(date) ?? {
      bookings: 0,
      actualRevenueUzs: 0,
      projectedRevenueUzs: 0,
    };
    return {
      date,
      label: formatDateRuShort(date),
      ...d,
    };
  });

  const heatmapDays = WEEKDAYS_MON_FIRST.map((wd) => ({
    dayIndex: wd.jsDay,
    label: wd.label,
    cells: HEATMAP_HOURS.map((hour) => ({
      hour,
      count: heatmapCounts.get(`${wd.jsDay}:${hour}`) ?? 0,
    })),
  }));

  return {
    range: { from: fromDateStr, to: toDateStr, barberId },
    summary: {
      totalBookings,
      completedCount,
      confirmedCount,
      pendingCount,
      cancelledCount,
      noShowCount,
      cancelRatePct: roundPct(cancelledCount, totalBookings),
      noShowRatePct: roundPct(noShowCount, totalBookings),
      actualRevenueUzs,
      projectedRevenueUzs,
      averageUtilizationPct: roundPct(totalBookedMin, totalAvailableMin),
      uniqueClientsCount: periodClientIds.size,
      returningClientsCount,
      retentionRatePct: roundPct(returningClientsCount, periodClientIds.size),
    },
    dailySeries,
    popularServices,
    barberUtilization,
    heatmap: {
      hours: HEATMAP_HOURS,
      days: heatmapDays,
      maxCount: maxHeat,
    },
  };
}
