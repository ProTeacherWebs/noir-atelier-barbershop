import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import prisma from "@/lib/db";
import { POST as createBookingRoute } from "@/app/api/bookings/route";
import { getBarberDaySchedule } from "@/lib/booking/schedule";
import {
  addDaysToDateStr,
  getTashkentDayBoundsUtc,
  getTashkentTodayStr,
} from "@/lib/time";

const TEST_PHONES = [
  "+998990000101",
  "+998990000102",
  "+998990000103",
  "+998990000104",
  "+998990000105",
];

describe("Booking concurrency protection (PostgreSQL btree_gist EXCLUDE)", () => {
  let barberId = "";
  let serviceId = "";
  let testDate = "";
  const testTime = "11:00";
  const createdBookingIds: string[] = [];

  beforeAll(async () => {
    const barber = await prisma.barber.findFirst({
      where: { isActive: true },
      include: {
        barberServices: {
          include: { service: true },
        },
      },
      orderBy: { sortOrder: "asc" },
    });

    if (!barber || barber.barberServices.length === 0) {
      throw new Error("Для concurrency-теста нужен активный барбер с услугами в БД");
    }

    barberId = barber.id;
    serviceId = barber.barberServices[0].serviceId;

    // Подбираем гарантированно свободный рабочий день ~75 дней вперёд
    const baseDate = addDaysToDateStr(getTashkentTodayStr(), 75);
    for (let i = 0; i < 30; i += 1) {
      const candidate = addDaysToDateStr(baseDate, i);
      const schedule = await getBarberDaySchedule(barberId, candidate);
      if (!schedule.available) continue;

      const { startUtc, endUtc } = getTashkentDayBoundsUtc(candidate);
      const existingCount = await prisma.booking.count({
        where: {
          barberId,
          startsAt: { lt: endUtc },
          endsAt: { gt: startUtc },
          status: { in: ["PENDING", "CONFIRMED"] },
        },
      });

      if (existingCount === 0) {
        testDate = candidate;
        break;
      }
    }

    if (!testDate) {
      throw new Error("Не удалось найти свободную дату для concurrency-теста");
    }
  });

  afterAll(async () => {
    if (createdBookingIds.length > 0) {
      await prisma.booking.deleteMany({
        where: { id: { in: createdBookingIds } },
      });
    }
    await prisma.booking.deleteMany({
      where: {
        client: {
          phone: { in: TEST_PHONES },
        },
      },
    });
    await prisma.client.deleteMany({
      where: {
        phone: { in: TEST_PHONES },
      },
    });
    await prisma.$disconnect();
  });

  it("allows exactly 1 booking and returns 409 SLOT_CONFLICT for 4 simultaneous requests", async () => {
    const requests = TEST_PHONES.map((phone, idx) => {
      const req = new NextRequest("http://localhost:3000/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          barberId,
          serviceId,
          date: testDate,
          time: testTime,
          clientName: `Тест Гость ${idx + 1}`,
          clientPhone: phone,
          source: "WEB",
        }),
      });
      return createBookingRoute(req);
    });

    const responses = await Promise.all(requests);
    const results = await Promise.all(
      responses.map(async (res) => ({
        status: res.status,
        body: (await res.json()) as {
          booking?: { id: string; publicToken: string };
          telegramDeepLink?: string;
          code?: string;
          availableSlots?: string[];
          error?: string;
        },
      }))
    );

    const successes = results.filter((r) => r.status === 201);
    const conflicts = results.filter((r) => r.status === 409);

    for (const s of successes) {
      if (s.body.booking?.id) {
        createdBookingIds.push(s.body.booking.id);
      }
    }

    expect(successes).toHaveLength(1);
    expect(conflicts).toHaveLength(4);

    const winner = successes[0];
    expect(winner.body.booking?.publicToken).toBeTruthy();
    expect(winner.body.telegramDeepLink).toContain("?start=booking_");

    for (const conflict of conflicts) {
      expect(conflict.body.code).toBe("SLOT_CONFLICT");
      expect(Array.isArray(conflict.body.availableSlots)).toBe(true);
      expect(conflict.body.availableSlots).not.toContain(testTime);
    }
  });
});
