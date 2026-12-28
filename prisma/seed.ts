import bcrypt from "bcryptjs";
import {
  BookingSource,
  BookingStatus,
  ExceptionType,
  PaymentStatus,
  PrismaClient,
  Role,
} from "@prisma/client";
import { BARBERS, SERVICE_CATEGORIES, SERVICES } from "../src/lib/mock-data";

const prisma = new PrismaClient();

const TASHKENT_TZ = "Asia/Tashkent";
const ADMIN_EMAIL = "admin@noiratelier.uz";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || "AdminNoir2026!";
const BARBER_PASSWORD = process.env.SEED_BARBER_PASSWORD || "BarberNoir2026!";

const BARBER_EMAIL_BY_SLUG: Record<string, string> = {
  "timur-karimov": "timur@noiratelier.uz",
  "ruslan-alimov": "ruslan@noiratelier.uz",
  "aziz-rahimov": "aziz@noiratelier.uz",
  "dmitry-volkov": "dmitry@noiratelier.uz",
};

function getTashkentTodayStr(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TASHKENT_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function addDays(dateStr: string, days: number): string {
  const date = new Date(`${dateStr}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function toDbDate(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00.000Z`);
}

function tashkentDateTime(dateStr: string, hhmm: string): Date {
  return new Date(`${dateStr}T${hhmm}:00+05:00`);
}

/**
 * Находит ближайшую дату со сдвигом `baseOffsetDays` (вперед или назад),
 * которая НЕ является выходным днём барбера.
 */
function findWorkingDate(
  todayStr: string,
  baseOffsetDays: number,
  weeklyDayOff: number,
  direction: 1 | -1
): string {
  let offset = baseOffsetDays;
  for (let i = 0; i < 7; i += 1) {
    const candidate = addDays(todayStr, offset);
    const dow = new Date(`${candidate}T12:00:00Z`).getUTCDay();
    if (dow !== weeklyDayOff) {
      return candidate;
    }
    offset += direction;
  }
  return addDays(todayStr, baseOffsetDays);
}

interface SeedBookingSpec {
  token: string;
  barberSlug: string;
  serviceSlug: string;
  clientPhone: string;
  dateOffset: number;
  time: string;
  status: BookingStatus;
  source: BookingSource;
  comment?: string;
  cancelReason?: string;
  paid?: boolean;
  review?: {
    rating: number;
    comment: string;
    adminReply?: string;
  };
}

async function main() {
  console.log("Seeding NOIR ATELIER database...");
  const todayStr = getTashkentTodayStr();

  const [adminHash, barberHash] = await Promise.all([
    bcrypt.hash(ADMIN_PASSWORD, 10),
    bcrypt.hash(BARBER_PASSWORD, 10),
  ]);

  // 1. Администратор
  await prisma.user.upsert({
    where: { email: ADMIN_EMAIL },
    update: {
      name: "Администратор NOIR",
      role: Role.ADMIN,
      isActive: true,
    },
    create: {
      email: ADMIN_EMAIL,
      passwordHash: adminHash,
      role: Role.ADMIN,
      name: "Администратор NOIR",
      isActive: true,
    },
  });

  // 2. Категории услуг
  const categoryIdByMockId = new Map<string, string>();
  for (const cat of SERVICE_CATEGORIES) {
    const saved = await prisma.serviceCategory.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        sortOrder: cat.sortOrder,
      },
      create: {
        name: cat.name,
        slug: cat.slug,
        sortOrder: cat.sortOrder,
      },
    });
    categoryIdByMockId.set(cat.id, saved.id);
  }

  // 3. Услуги в UZS
  const serviceIdByMockId = new Map<string, string>();
  const serviceBySlug = new Map<
    string,
    { id: string; priceUzs: number; durationMin: number }
  >();
  for (const srv of SERVICES) {
    const categoryId = categoryIdByMockId.get(srv.categoryId);
    if (!categoryId) {
      throw new Error(`Не найдена категория для услуги ${srv.slug}`);
    }
    const saved = await prisma.service.upsert({
      where: { slug: srv.slug },
      update: {
        categoryId,
        name: srv.name,
        description: srv.description,
        includes: srv.includes,
        durationMin: srv.durationMin,
        priceUzs: srv.priceUzs,
        isPopular: srv.isPopular,
        isActive: true,
        sortOrder: srv.sortOrder,
      },
      create: {
        categoryId,
        name: srv.name,
        slug: srv.slug,
        description: srv.description,
        includes: srv.includes,
        durationMin: srv.durationMin,
        priceUzs: srv.priceUzs,
        isPopular: srv.isPopular,
        isActive: true,
        sortOrder: srv.sortOrder,
      },
    });
    serviceIdByMockId.set(srv.id, saved.id);
    serviceBySlug.set(srv.slug, {
      id: saved.id,
      priceUzs: saved.priceUzs,
      durationMin: saved.durationMin,
    });
  }

  // 4. Аккаунты барберов, профили, портфолио, привязка услуг и регулярные графики
  const barberBySlug = new Map<
    string,
    { id: string; weeklyDayOff: number; name: string }
  >();
  const customTermsByKey = new Map<
    string,
    { priceUzs?: number; durationMin?: number }
  >();

  for (const brb of BARBERS) {
    const email = BARBER_EMAIL_BY_SLUG[brb.slug] ?? `${brb.slug}@noiratelier.uz`;
    const user = await prisma.user.upsert({
      where: { email },
      update: {
        name: brb.name,
        role: Role.BARBER,
        isActive: true,
      },
      create: {
        email,
        passwordHash: barberHash,
        role: Role.BARBER,
        name: brb.name,
        isActive: true,
      },
    });

    const barber = await prisma.barber.upsert({
      where: { slug: brb.slug },
      update: {
        userId: user.id,
        name: brb.name,
        grade: brb.grade,
        experienceYears: brb.experienceYears,
        bio: brb.bio,
        approach: brb.approach,
        specialties: brb.specialties,
        avatarUrl: brb.avatarUrl,
        sortOrder: brb.sortOrder,
        isActive: brb.isActive,
      },
      create: {
        userId: user.id,
        slug: brb.slug,
        name: brb.name,
        grade: brb.grade,
        experienceYears: brb.experienceYears,
        bio: brb.bio,
        approach: brb.approach,
        specialties: brb.specialties,
        avatarUrl: brb.avatarUrl,
        sortOrder: brb.sortOrder,
        isActive: brb.isActive,
      },
    });

    barberBySlug.set(brb.slug, {
      id: barber.id,
      weeklyDayOff: brb.weeklyDayOff,
      name: barber.name,
    });

    // Портфолио (не перезаписываем существующие записи в БД)
    const existingPortfolioCount = await prisma.barberPortfolioImage.count({
      where: { barberId: barber.id },
    });
    if (existingPortfolioCount === 0 && brb.portfolio.length > 0) {
      await prisma.barberPortfolioImage.createMany({
        data: brb.portfolio.map((img) => ({
          barberId: barber.id,
          imageUrl: img.imageUrl,
          caption: img.caption,
          sortOrder: img.sortOrder,
        })),
      });
    }

    // Привязка услуг и индивидуальные цены
    for (const mockServiceId of brb.serviceIds) {
      const dbServiceId = serviceIdByMockId.get(mockServiceId);
      if (!dbServiceId) continue;
      const override = brb.serviceOverrides?.[mockServiceId];

      await prisma.barberService.upsert({
        where: {
          barberId_serviceId: {
            barberId: barber.id,
            serviceId: dbServiceId,
          },
        },
        update: {
          customPriceUzs: override?.priceUzs ?? null,
          customDurationMin: override?.durationMin ?? null,
        },
        create: {
          barberId: barber.id,
          serviceId: dbServiceId,
          customPriceUzs: override?.priceUzs ?? null,
          customDurationMin: override?.durationMin ?? null,
        },
      });

      const mockSrv = SERVICES.find((s) => s.id === mockServiceId);
      if (mockSrv && override) {
        customTermsByKey.set(`${brb.slug}:${mockSrv.slug}`, override);
      }
    }

    // Регулярный график (0=Вс..6=Сб)
    for (let dayOfWeek = 0; dayOfWeek <= 6; dayOfWeek += 1) {
      const isWorking = dayOfWeek !== brb.weeklyDayOff;
      await prisma.workingHours.upsert({
        where: {
          barberId_dayOfWeek: {
            barberId: barber.id,
            dayOfWeek,
          },
        },
        update: {
          isWorking,
          startTime: "10:00",
          endTime: "22:00",
          breakStart: isWorking ? "14:00" : null,
          breakEnd: isWorking ? "15:00" : null,
        },
        create: {
          barberId: barber.id,
          dayOfWeek,
          isWorking,
          startTime: "10:00",
          endTime: "22:00",
          breakStart: isWorking ? "14:00" : null,
          breakEnd: isWorking ? "15:00" : null,
        },
      });
    }
  }

  // 5. Примеры всех 5 типов исключений расписания (на горизонт +10..+25 дней, чтобы не мешать текущим слотам)
  const exceptionSpecs: Array<{
    barberSlug: string;
    type: ExceptionType;
    offsetFrom: number;
    offsetTo: number;
    startTime?: string;
    endTime?: string;
    reason: string;
    createdByRole: Role;
  }> = [
    {
      barberSlug: "timur-karimov",
      type: ExceptionType.DAY_OFF,
      offsetFrom: 12,
      offsetTo: 12,
      reason: "Проведение мастер-класса (seed)",
      createdByRole: Role.ADMIN,
    },
    {
      barberSlug: "ruslan-alimov",
      type: ExceptionType.VACATION,
      offsetFrom: 18,
      offsetTo: 21,
      reason: "Плановый отпуск (seed)",
      createdByRole: Role.ADMIN,
    },
    {
      barberSlug: "aziz-rahimov",
      type: ExceptionType.SICK_LEAVE,
      offsetFrom: 15,
      offsetTo: 16,
      reason: "Больничный лист (seed)",
      createdByRole: Role.BARBER,
    },
    {
      barberSlug: "dmitry-volkov",
      type: ExceptionType.CUSTOM_HOURS,
      offsetFrom: 10,
      offsetTo: 10,
      startTime: "12:00",
      endTime: "20:00",
      reason: "Сокращённая смена (seed)",
      createdByRole: Role.ADMIN,
    },
    {
      barberSlug: "timur-karimov",
      type: ExceptionType.EXTRA_BREAK,
      offsetFrom: 9,
      offsetTo: 9,
      startTime: "16:30",
      endTime: "17:30",
      reason: "Съёмка портфолио (seed)",
      createdByRole: Role.BARBER,
    },
  ];

  for (const spec of exceptionSpecs) {
    const barber = barberBySlug.get(spec.barberSlug);
    if (!barber) continue;
    const existing = await prisma.scheduleException.findFirst({
      where: {
        barberId: barber.id,
        type: spec.type,
        reason: spec.reason,
      },
    });
    if (!existing) {
      await prisma.scheduleException.create({
        data: {
          barberId: barber.id,
          dateFrom: toDbDate(addDays(todayStr, spec.offsetFrom)),
          dateTo: toDbDate(addDays(todayStr, spec.offsetTo)),
          type: spec.type,
          startTime: spec.startTime ?? null,
          endTime: spec.endTime ?? null,
          reason: spec.reason,
          createdByRole: spec.createdByRole,
        },
      });
    }
  }

  // 6. Клиенты и приватные заметки мастеров
  const clientSpecs = [
    { name: "Санжар Мурадов", phone: "+998901112201", username: "sanjarm" },
    { name: "Фаррух Алиев", phone: "+998901112202", username: "farrukh_a" },
    { name: "Александр Ким", phone: "+998901112203", username: "alex_kim" },
    { name: "Жасур Ташев", phone: "+998901112204", username: "jasur_t" },
    { name: "Даниёр Бакиров", phone: "+998901112205", username: "daniyor_b" },
    { name: "Отабек Усманов", phone: "+998901112206", username: "otabek_u" },
    { name: "Шерзод Каримов", phone: "+998901112207", username: "sherzod_k" },
    { name: "Максим Орлов", phone: "+998901112208", username: "max_orlov" },
  ];

  const clientIdByPhone = new Map<string, string>();
  for (const c of clientSpecs) {
    const saved = await prisma.client.upsert({
      where: { phone: c.phone },
      update: {
        name: c.name,
        telegramUsername: c.username,
      },
      create: {
        name: c.name,
        phone: c.phone,
        telegramUsername: c.username,
      },
    });
    clientIdByPhone.set(c.phone, saved.id);
  }

  const noteSpecs = [
    {
      phone: "+998901112201",
      barberSlug: "timur-karimov",
      note: "Виски 6 мм с плавным выходом к 9 мм, топ-зона только ножницами. Предпочитает двойной эспрессо без сахара.",
    },
    {
      phone: "+998901112202",
      barberSlug: "ruslan-alimov",
      note: "Mid skin fade, борода чёткой линией по щекам. Использовать матовую глину, без сильного блеска.",
    },
    {
      phone: "+998901112203",
      barberSlug: "dmitry-volkov",
      note: "Чувствительная кожа на шее — обязательно дополнительное пре-шейв масло и холодный компресс.",
    },
    {
      phone: "+998901112204",
      barberSlug: "aziz-rahimov",
      note: "Текстурный crop с лёгкой филировкой чёлки, просит не укорачивать макушку сильно.",
    },
  ];

  for (const n of noteSpecs) {
    const clientId = clientIdByPhone.get(n.phone);
    const barber = barberBySlug.get(n.barberSlug);
    if (!clientId || !barber) continue;
    await prisma.clientBarberNote.upsert({
      where: {
        clientId_barberId: {
          clientId,
          barberId: barber.id,
        },
      },
      update: { note: n.note },
      create: {
        clientId,
        barberId: barber.id,
        note: n.note,
      },
    });
  }

  // 7. Записи (исторические COMPLETED, CANCELLED, NO_SHOW и предстоящие CONFIRMED), оплаты Paycom и отзывы
  const bookingSpecs: SeedBookingSpec[] = [
    // COMPLETED (16 шт. — с повторными визитами для расчёта возвращаемости)
    {
      token: "seed_bk_01",
      barberSlug: "timur-karimov",
      serviceSlug: "atelier-complex",
      clientPhone: "+998901112201",
      dateOffset: -24,
      time: "11:00",
      status: BookingStatus.COMPLETED,
      source: BookingSource.WEB,
      review: {
        rating: 5,
        comment:
          "Лучший сервис в Ташкенте. Тимур выстроил форму так, что спустя три недели стрижка ложится сама. Отдельное удовольствие — свет, тишина и эспрессо.",
        adminReply: "Благодарим, Санжар! Всегда рады видеть вас в NOIR ATELIER.",
      },
    },
    {
      token: "seed_bk_02",
      barberSlug: "ruslan-alimov",
      serviceSlug: "skin-fade",
      clientPhone: "+998901112202",
      dateOffset: -22,
      time: "16:00",
      status: BookingStatus.COMPLETED,
      source: BookingSource.TELEGRAM_AI_BOT,
      paid: true,
      review: {
        rating: 5,
        comment:
          "Хожу только к Руслану за fade. Переход идеально плавный без единой жёсткой линии, борода ровная. Очень удобно записываться в Telegram.",
      },
    },
    {
      token: "seed_bk_03",
      barberSlug: "dmitry-volkov",
      serviceSlug: "royal-shave",
      clientPhone: "+998901112203",
      dateOffset: -20,
      time: "12:00",
      status: BookingStatus.COMPLETED,
      source: BookingSource.TELEGRAM_MINI_APP,
      review: {
        rating: 5,
        comment:
          "Впервые попробовал влажное бритьё опасной бритвой у Дмитрия — ноль раздражения, идеальное распаривание и настоящая культура работы.",
        adminReply: "Александр, спасибо за отзыв! Ждём вас снова у Дмитрия.",
      },
    },
    {
      token: "seed_bk_04",
      barberSlug: "aziz-rahimov",
      serviceSlug: "signature-cut",
      clientPhone: "+998901112204",
      dateOffset: -19,
      time: "18:00",
      status: BookingStatus.COMPLETED,
      source: BookingSource.WEB,
      review: {
        rating: 5,
        comment:
          "Азиз с первого раза понял, что мне нужно, и отговорил от формы, которая не подошла бы под рост волос. Интерьер — чистый кайф.",
      },
    },
    {
      token: "seed_bk_05",
      barberSlug: "timur-karimov",
      serviceSlug: "long-scissor-cut",
      clientPhone: "+998901112205",
      dateOffset: -17,
      time: "15:30",
      status: BookingStatus.COMPLETED,
      source: BookingSource.ADMIN,
      review: {
        rating: 5,
        comment:
          "Наконец-то нашёл место, где не боятся работать ножницами на среднюю длину. Аккуратно, вдумчиво и точно по времени без ожидания.",
      },
    },
    {
      token: "seed_bk_06",
      barberSlug: "ruslan-alimov",
      serviceSlug: "beard-sculpt",
      clientPhone: "+998901112206",
      dateOffset: -15,
      time: "10:30",
      status: BookingStatus.COMPLETED,
      source: BookingSource.TELEGRAM_MINI_APP,
    },
    {
      token: "seed_bk_07",
      barberSlug: "dmitry-volkov",
      serviceSlug: "signature-cut",
      clientPhone: "+998901112207",
      dateOffset: -14,
      time: "17:00",
      status: BookingStatus.COMPLETED,
      source: BookingSource.WEB,
    },
    {
      token: "seed_bk_08",
      barberSlug: "aziz-rahimov",
      serviceSlug: "face-detox",
      clientPhone: "+998901112208",
      dateOffset: -12,
      time: "19:30",
      status: BookingStatus.COMPLETED,
      source: BookingSource.TELEGRAM_AI_BOT,
      paid: true,
    },
    {
      token: "seed_bk_09",
      barberSlug: "timur-karimov",
      serviceSlug: "signature-cut",
      clientPhone: "+998901112201",
      dateOffset: -10,
      time: "12:00",
      status: BookingStatus.COMPLETED,
      source: BookingSource.TELEGRAM_MINI_APP,
    },
    {
      token: "seed_bk_10",
      barberSlug: "ruslan-alimov",
      serviceSlug: "cut-and-beard",
      clientPhone: "+998901112202",
      dateOffset: -9,
      time: "18:30",
      status: BookingStatus.COMPLETED,
      source: BookingSource.WEB,
      review: {
        rating: 5,
        comment: "Стабильно идеальный результат второй визит подряд.",
      },
    },
    {
      token: "seed_bk_11",
      barberSlug: "dmitry-volkov",
      serviceSlug: "beard-sculpt",
      clientPhone: "+998901112203",
      dateOffset: -8,
      time: "11:00",
      status: BookingStatus.COMPLETED,
      source: BookingSource.ADMIN,
    },
    {
      token: "seed_bk_12",
      barberSlug: "aziz-rahimov",
      serviceSlug: "skin-fade",
      clientPhone: "+998901112204",
      dateOffset: -7,
      time: "16:30",
      status: BookingStatus.COMPLETED,
      source: BookingSource.TELEGRAM_AI_BOT,
      paid: true,
    },
    {
      token: "seed_bk_13",
      barberSlug: "timur-karimov",
      serviceSlug: "beard-sculpt",
      clientPhone: "+998901112206",
      dateOffset: -5,
      time: "17:00",
      status: BookingStatus.COMPLETED,
      source: BookingSource.WEB,
    },
    {
      token: "seed_bk_14",
      barberSlug: "ruslan-alimov",
      serviceSlug: "buzz-cut",
      clientPhone: "+998901112207",
      dateOffset: -4,
      time: "12:30",
      status: BookingStatus.COMPLETED,
      source: BookingSource.TELEGRAM_MINI_APP,
    },
    {
      token: "seed_bk_15",
      barberSlug: "dmitry-volkov",
      serviceSlug: "atelier-complex",
      clientPhone: "+998901112208",
      dateOffset: -3,
      time: "15:30",
      status: BookingStatus.COMPLETED,
      source: BookingSource.WEB,
    },
    {
      token: "seed_bk_16",
      barberSlug: "aziz-rahimov",
      serviceSlug: "event-styling",
      clientPhone: "+998901112205",
      dateOffset: -2,
      time: "20:00",
      status: BookingStatus.COMPLETED,
      source: BookingSource.ADMIN,
    },
    // CANCELLED (2 шт.)
    {
      token: "seed_bk_17",
      barberSlug: "timur-karimov",
      serviceSlug: "signature-cut",
      clientPhone: "+998901112207",
      dateOffset: -11,
      time: "19:00",
      status: BookingStatus.CANCELLED,
      source: BookingSource.WEB,
      cancelReason: "Планы изменились",
    },
    {
      token: "seed_bk_18",
      barberSlug: "ruslan-alimov",
      serviceSlug: "skin-fade",
      clientPhone: "+998901112208",
      dateOffset: -6,
      time: "10:00",
      status: BookingStatus.CANCELLED,
      source: BookingSource.TELEGRAM_MINI_APP,
      cancelReason: "Командировка",
    },
    // NO_SHOW (2 шт.)
    {
      token: "seed_bk_19",
      barberSlug: "aziz-rahimov",
      serviceSlug: "signature-cut",
      clientPhone: "+998901112206",
      dateOffset: -13,
      time: "11:30",
      status: BookingStatus.NO_SHOW,
      source: BookingSource.WEB,
    },
    {
      token: "seed_bk_20",
      barberSlug: "dmitry-volkov",
      serviceSlug: "royal-shave",
      clientPhone: "+998901112205",
      dateOffset: -5,
      time: "19:00",
      status: BookingStatus.NO_SHOW,
      source: BookingSource.TELEGRAM_MINI_APP,
    },
    // Предстоящие CONFIRMED (6 шт. — строго не пересекаются и вне обеда 14:00–15:00)
    {
      token: "seed_bk_21",
      barberSlug: "timur-karimov",
      serviceSlug: "signature-cut",
      clientPhone: "+998901112201",
      dateOffset: 2,
      time: "11:00",
      status: BookingStatus.CONFIRMED,
      source: BookingSource.WEB,
      comment: "Как в прошлый раз",
    },
    {
      token: "seed_bk_22",
      barberSlug: "ruslan-alimov",
      serviceSlug: "skin-fade",
      clientPhone: "+998901112202",
      dateOffset: 2,
      time: "17:00",
      status: BookingStatus.CONFIRMED,
      source: BookingSource.TELEGRAM_AI_BOT,
      paid: true,
    },
    {
      token: "seed_bk_23",
      barberSlug: "dmitry-volkov",
      serviceSlug: "beard-sculpt",
      clientPhone: "+998901112203",
      dateOffset: 3,
      time: "12:30",
      status: BookingStatus.CONFIRMED,
      source: BookingSource.TELEGRAM_MINI_APP,
    },
    {
      token: "seed_bk_24",
      barberSlug: "aziz-rahimov",
      serviceSlug: "cut-and-beard",
      clientPhone: "+998901112204",
      dateOffset: 3,
      time: "16:00",
      status: BookingStatus.CONFIRMED,
      source: BookingSource.WEB,
    },
    {
      token: "seed_bk_25",
      barberSlug: "timur-karimov",
      serviceSlug: "atelier-complex",
      clientPhone: "+998901112205",
      dateOffset: 4,
      time: "15:30",
      status: BookingStatus.CONFIRMED,
      source: BookingSource.TELEGRAM_AI_BOT,
      paid: true,
    },
    {
      token: "seed_bk_26",
      barberSlug: "ruslan-alimov",
      serviceSlug: "beard-camo",
      clientPhone: "+998901112206",
      dateOffset: 5,
      time: "18:30",
      status: BookingStatus.CONFIRMED,
      source: BookingSource.ADMIN,
    },
  ];

  for (const spec of bookingSpecs) {
    const barber = barberBySlug.get(spec.barberSlug);
    const service = serviceBySlug.get(spec.serviceSlug);
    const clientId = clientIdByPhone.get(spec.clientPhone);

    if (!barber || !service || !clientId) {
      throw new Error(`Не найдены зависимости для записи ${spec.token}`);
    }

    const customTerms = customTermsByKey.get(
      `${spec.barberSlug}:${spec.serviceSlug}`
    );
    const priceUzs = customTerms?.priceUzs ?? service.priceUzs;
    const durationMin = customTerms?.durationMin ?? service.durationMin;

    const existingBooking = await prisma.booking.findUnique({
      where: { publicToken: spec.token },
    });

    const direction: 1 | -1 = spec.dateOffset >= 0 ? 1 : -1;
    let dateStr = findWorkingDate(
      todayStr,
      spec.dateOffset,
      barber.weeklyDayOff,
      direction
    );
    let startsAt = tashkentDateTime(dateStr, spec.time);
    let endsAt = new Date(startsAt.getTime() + durationMin * 60_000);

    let booking = existingBooking;
    if (!booking) {
      // Если активная бронь перекрывается с уже существующей в БД, сдвигаем дату вперёд/назад
      if (
        spec.status === BookingStatus.CONFIRMED ||
        spec.status === BookingStatus.PENDING
      ) {
        let shiftOffset = spec.dateOffset;
        for (let attempt = 0; attempt < 21; attempt += 1) {
          const conflict = await prisma.booking.findFirst({
            where: {
              barberId: barber.id,
              status: { in: [BookingStatus.PENDING, BookingStatus.CONFIRMED] },
              startsAt: { lt: endsAt },
              endsAt: { gt: startsAt },
            },
            select: { id: true },
          });
          if (!conflict) break;
          shiftOffset += 1;
          dateStr = findWorkingDate(
            todayStr,
            shiftOffset,
            barber.weeklyDayOff,
            1
          );
          startsAt = tashkentDateTime(dateStr, spec.time);
          endsAt = new Date(startsAt.getTime() + durationMin * 60_000);
        }
      }

      booking = await prisma.booking.create({
        data: {
          publicToken: spec.token,
          barberId: barber.id,
          serviceId: service.id,
          clientId,
          startsAt,
          endsAt,
          status: spec.status,
          source: spec.source,
          priceUzs,
          durationMin,
          clientComment: spec.comment ?? null,
          paymentRequired: Boolean(spec.paid),
          paymentExpiresAt: null,
          cancelledAt:
            spec.status === BookingStatus.CANCELLED ? endsAt : null,
          cancelReason: spec.cancelReason ?? null,
          completedAt:
            spec.status === BookingStatus.COMPLETED ? endsAt : null,
        },
      });
    }

    if (spec.paid) {
      const invoicePayload = `seed_pay_${spec.token}`;
      await prisma.payment.upsert({
        where: { invoicePayload },
        update: {
          status: PaymentStatus.PAID,
          amountUzs: priceUzs,
          amountTiyin: priceUzs * 100,
        },
        create: {
          bookingId: booking.id,
          provider: "PAYCOM",
          status: PaymentStatus.PAID,
          amountUzs: priceUzs,
          amountTiyin: priceUzs * 100,
          invoicePayload,
          telegramPaymentChargeId: `tg_seed_${spec.token}`,
          providerPaymentChargeId: `paycom_seed_${spec.token}`,
          paidAt: startsAt,
        },
      });
    }

    if (spec.review) {
      await prisma.review.upsert({
        where: { bookingId: booking.id },
        update: {
          rating: spec.review.rating,
          comment: spec.review.comment,
          adminReply: spec.review.adminReply ?? null,
          isPublished: true,
        },
        create: {
          bookingId: booking.id,
          barberId: barber.id,
          clientId,
          rating: spec.review.rating,
          comment: spec.review.comment,
          adminReply: spec.review.adminReply ?? null,
          isPublished: true,
          source: "TELEGRAM",
        },
      });
    }
  }

  console.log("Seed completed successfully.");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
