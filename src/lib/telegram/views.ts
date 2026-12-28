import { Prisma } from "@prisma/client";
import { InlineKeyboard, type Context } from "grammy";
import prisma from "@/lib/db";
import { readDraftBooking } from "@/lib/ai/barber-agent";
import { expireUnpaidBookings } from "@/lib/booking/service";
import {
  getAvailableSlotsForDate,
  resolveBarberServiceTerms,
} from "@/lib/booking/slots";
import { formatDuration, formatUzs, getTashkentClock } from "@/lib/format";
import { SHOP_INFO } from "@/lib/mock-data";
import {
  addDaysToDateStr,
  formatDateRuLong,
  formatDateRuShort,
  getTashkentTodayStr,
  utcToTashkentDateStr,
  utcToTashkentTimeStr,
} from "@/lib/time";
import {
  buildAiWelcomeInlineKeyboard,
  buildBackToMenuKeyboard,
  buildBookingActionsKeyboard,
  buildContactsInlineKeyboard,
  buildMainMenuInlineKeyboard,
} from "./keyboards";

export function getAppUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000")
    .trim()
    .replace(/\/+$/, "");
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function truncateLabel(text: string, maxLen = 28): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxLen) return trimmed;
  return `${trimmed.slice(0, maxLen - 1)}…`;
}

async function sendOrEditHtml(
  ctx: Context,
  text: string,
  replyMarkup: InlineKeyboard,
  edit: boolean
): Promise<void> {
  if (edit && ctx.callbackQuery?.message) {
    try {
      await ctx.editMessageText(text, {
        parse_mode: "HTML",
        reply_markup: replyMarkup,
      });
      return;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.toLowerCase().includes("message is not modified")) {
        return;
      }
      // Fallback to sending a new message if editing fails
    }
  }

  await ctx.reply(text, {
    parse_mode: "HTML",
    reply_markup: replyMarkup,
  });
}

export async function renderMainMenu(
  ctx: Context,
  edit = false
): Promise<void> {
  const appUrl = getAppUrl();
  const clock = getTashkentClock();
  const statusIcon = clock.isOpen ? "🟢" : "🌙";

  const text = [
    `<b>${escapeHtml(SHOP_INFO.name)}</b>`,
    "<i>Ателье мужской стрижки и бритья</i>",
    "",
    `${statusIcon} <b>Сейчас в Ташкенте ${clock.timeString}</b> — ${clock.statusLabel}`,
    `📍 ${escapeHtml(SHOP_INFO.address)}`,
    "",
    "Выберите действие:",
  ].join("\n");

  await sendOrEditHtml(ctx, text, buildMainMenuInlineKeyboard(appUrl), edit);
}

export async function renderAiMode(
  ctx: Context,
  edit = false
): Promise<void> {
  const chatId = String(ctx.chat?.id ?? ctx.from?.id ?? "");
  if (chatId) {
    await prisma.botSession.upsert({
      where: { telegramChatId: chatId },
      update: {
        state: "AI_CHAT",
        draftBookingJson: Prisma.JsonNull,
      },
      create: {
        telegramChatId: chatId,
        state: "AI_CHAT",
        draftBookingJson: Prisma.JsonNull,
      },
    });
  }

  const text = [
    "<b>🤖 ИИ-ассистент NOIR ATELIER</b>",
    "",
    "Напишите свободным текстом, как вам удобно. Например:",
    "<i>«Запиши меня завтра к Сардору на стрижку около 16:00»</i>",
    "",
    "Или нажмите быстрый запрос ниже:",
  ].join("\n");

  await sendOrEditHtml(ctx, text, buildAiWelcomeInlineKeyboard(), edit);
}

export async function renderServicesCategories(
  ctx: Context,
  edit = false
): Promise<void> {
  const categories = await prisma.serviceCategory.findMany({
    where: { services: { some: { isActive: true } } },
    include: {
      _count: {
        select: {
          services: { where: { isActive: true } },
        },
      },
    },
    orderBy: { sortOrder: "asc" },
  });

  if (categories.length === 0) {
    await sendOrEditHtml(
      ctx,
      "Список услуг сейчас обновляется. Попробуйте чуть позже.",
      buildBackToMenuKeyboard(),
      edit
    );
    return;
  }

  const kb = new InlineKeyboard();
  categories.forEach((cat) => {
    kb.text(
      `${truncateLabel(cat.name, 26)} (${cat._count.services})`,
      `info_cat:${cat.id}`
    ).row();
  });
  kb.text("✂️ Записаться сразу", "menu:book").row();
  kb.text("🏠 Главное меню", "menu:home");

  await sendOrEditHtml(
    ctx,
    "<b>📋 Услуги и цены</b>\n\nВыберите категорию, чтобы посмотреть прайс и записаться:",
    kb,
    edit
  );
}

export async function renderCategoryServices(
  ctx: Context,
  categoryId: string,
  edit = false
): Promise<void> {
  const category = await prisma.serviceCategory.findUnique({
    where: { id: categoryId },
    include: {
      services: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
      },
    },
  });

  if (!category || category.services.length === 0) {
    await renderServicesCategories(ctx, edit);
    return;
  }

  const lines = [`<b>${escapeHtml(category.name)}</b>`, ""];
  const kb = new InlineKeyboard();

  for (const svc of category.services) {
    lines.push(
      `• <b>${escapeHtml(svc.name)}</b> — ${formatDuration(svc.durationMin)} · <b>${formatUzs(svc.priceUzs)}</b>`
    );
    kb.text(
      `✂️ ${truncateLabel(svc.name, 22)} · ${formatUzs(svc.priceUzs)}`,
      `book_svc:${svc.id}`
    ).row();
  }

  kb.text("⬅️ К категориям", "menu:services").text("🏠 Меню", "menu:home");

  await sendOrEditHtml(ctx, lines.join("\n"), kb, edit);
}

export async function renderBarbersList(
  ctx: Context,
  edit = false
): Promise<void> {
  const barbers = await prisma.barber.findMany({
    where: { isActive: true },
    select: {
      id: true,
      name: true,
      grade: true,
      experienceYears: true,
    },
    orderBy: { sortOrder: "asc" },
  });

  if (barbers.length === 0) {
    await sendOrEditHtml(
      ctx,
      "Список мастеров сейчас обновляется.",
      buildBackToMenuKeyboard(),
      edit
    );
    return;
  }

  const kb = new InlineKeyboard();
  for (const b of barbers) {
    kb.text(
      `💈 ${truncateLabel(b.name, 20)} · ${truncateLabel(b.grade, 14)}`,
      `info_barber:${b.id}`
    ).row();
  }
  kb.text("🏠 Главное меню", "menu:home");

  await sendOrEditHtml(
    ctx,
    "<b>💈 Наши мастера</b>\n\nВыберите мастера, чтобы узнать подробнее и записаться:",
    kb,
    edit
  );
}

export async function renderBarberProfile(
  ctx: Context,
  barberId: string,
  edit = false
): Promise<void> {
  const barber = await prisma.barber.findFirst({
    where: { id: barberId, isActive: true },
    select: {
      id: true,
      name: true,
      grade: true,
      experienceYears: true,
      specialties: true,
      bio: true,
    },
  });

  if (!barber) {
    await renderBarbersList(ctx, edit);
    return;
  }

  const shortBio =
    barber.bio.length > 260 ? `${barber.bio.slice(0, 259).trim()}…` : barber.bio;
  const specLine =
    barber.specialties.length > 0
      ? `<b>Специализации:</b> ${escapeHtml(barber.specialties.slice(0, 5).join(", "))}`
      : "";

  const lines = [
    `<b>${escapeHtml(barber.name)}</b>`,
    `<i>${escapeHtml(barber.grade)} · стаж ${barber.experienceYears} лет</i>`,
    "",
    escapeHtml(shortBio),
    ...(specLine ? ["", specLine] : []),
  ];

  const kb = new InlineKeyboard()
    .text("✂️ Записаться к мастеру", `book_pick_barber:${barber.id}`)
    .row()
    .text("⬅️ К мастерам", "menu:barbers")
    .text("🏠 Меню", "menu:home");

  await sendOrEditHtml(ctx, lines.join("\n"), kb, edit);
}

export async function renderBookSelectService(
  ctx: Context,
  edit = false,
  preselectedBarberId?: string
): Promise<void> {
  const chatId = String(ctx.chat?.id ?? ctx.from?.id ?? "");

  if (chatId) {
    await prisma.botSession.upsert({
      where: { telegramChatId: chatId },
      update: {
        state: "INLINE_BOOKING",
        draftBookingJson: preselectedBarberId
          ? ({ barberId: preselectedBarberId } as unknown as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      },
      create: {
        telegramChatId: chatId,
        state: "INLINE_BOOKING",
        draftBookingJson: preselectedBarberId
          ? ({ barberId: preselectedBarberId } as unknown as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      },
    });
  }

  let services: Array<{
    id: string;
    name: string;
    priceUzs: number;
    durationMin: number;
  }> = [];
  let barberLabel: string | null = null;

  if (preselectedBarberId) {
    const barber = await prisma.barber.findFirst({
      where: { id: preselectedBarberId, isActive: true },
      select: {
        name: true,
        barberServices: {
          where: { service: { isActive: true } },
          select: {
            customPriceUzs: true,
            customDurationMin: true,
            service: {
              select: {
                id: true,
                name: true,
                priceUzs: true,
                durationMin: true,
                sortOrder: true,
              },
            },
          },
          orderBy: { service: { sortOrder: "asc" } },
        },
      },
    });
    if (barber) {
      barberLabel = barber.name;
      services = barber.barberServices.map((bs) => ({
        id: bs.service.id,
        name: bs.service.name,
        priceUzs: bs.customPriceUzs ?? bs.service.priceUzs,
        durationMin: bs.customDurationMin ?? bs.service.durationMin,
      }));
    }
  }

  if (services.length === 0) {
    const all = await prisma.service.findMany({
      where: { isActive: true },
      select: { id: true, name: true, priceUzs: true, durationMin: true },
      orderBy: [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }],
      take: 14,
    });
    services = all;
  }

  const kb = new InlineKeyboard();
  for (const svc of services.slice(0, 14)) {
    kb.text(
      `${truncateLabel(svc.name, 22)} · ${formatUzs(svc.priceUzs)}`,
      `book_svc:${svc.id}`
    ).row();
  }

  const backCb = preselectedBarberId
    ? `info_barber:${preselectedBarberId}`
    : "menu:home";
  kb.text("⬅️ Назад", backCb).text("🏠 Меню", "menu:home");

  const header = barberLabel
    ? `<b>✂️ Шаг 1 — Выберите услугу</b>\nМастер: <b>${escapeHtml(barberLabel)}</b>`
    : "<b>✂️ Шаг 1 из 4 — Выберите услугу</b>";

  await sendOrEditHtml(ctx, header, kb, edit);
}

export async function renderBookSelectBarber(
  ctx: Context,
  serviceId: string,
  edit = false
): Promise<void> {
  const chatId = String(ctx.chat?.id ?? ctx.from?.id ?? "");
  const service = await prisma.service.findFirst({
    where: { id: serviceId, isActive: true },
    select: { id: true, name: true, priceUzs: true, durationMin: true },
  });

  if (!service) {
    await renderBookSelectService(ctx, edit);
    return;
  }

  if (chatId) {
    const session = await prisma.botSession.findUnique({
      where: { telegramChatId: chatId },
    });
    const draft = readDraftBooking(session?.draftBookingJson);

    if (draft.barberId) {
      const hasOverride = await prisma.barberService.findUnique({
        where: {
          barberId_serviceId: {
            barberId: draft.barberId,
            serviceId: service.id,
          },
        },
        select: { barberId: true },
      });
      const barberCount = await prisma.barberService.count({
        where: { barberId: draft.barberId },
      });
      if (hasOverride || barberCount === 0) {
        await renderBookSelectDate(ctx, draft.barberId, service.id, edit);
        return;
      }
    }

    await prisma.botSession.upsert({
      where: { telegramChatId: chatId },
      update: {
        state: "INLINE_BOOKING",
        draftBookingJson: {
          serviceId: service.id,
        } as unknown as Prisma.InputJsonValue,
      },
      create: {
        telegramChatId: chatId,
        state: "INLINE_BOOKING",
        draftBookingJson: {
          serviceId: service.id,
        } as unknown as Prisma.InputJsonValue,
      },
    });
  }

  const barbersWithService = await prisma.barber.findMany({
    where: {
      isActive: true,
      barberServices: { some: { serviceId: service.id } },
    },
    select: {
      id: true,
      name: true,
      grade: true,
      barberServices: {
        where: { serviceId: service.id },
        select: { customPriceUzs: true },
      },
    },
    orderBy: { sortOrder: "asc" },
  });

  const barbers =
    barbersWithService.length > 0
      ? barbersWithService
      : await prisma.barber.findMany({
          where: { isActive: true },
          select: { id: true, name: true, grade: true },
          orderBy: { sortOrder: "asc" },
        });

  const kb = new InlineKeyboard();
  for (const b of barbers) {
    const customPrice =
      "barberServices" in b && Array.isArray(b.barberServices)
        ? b.barberServices[0]?.customPriceUzs
        : null;
    const price = customPrice ?? service.priceUzs;
    kb.text(
      `💈 ${truncateLabel(b.name, 20)} · ${formatUzs(price)}`,
      `book_brb:${b.id}`
    ).row();
  }

  kb.text("⬅️ К услугам", "menu:book").text("🏠 Меню", "menu:home");

  await sendOrEditHtml(
    ctx,
    [
      "<b>💈 Шаг 2 из 4 — Выберите мастера</b>",
      `Услуга: <b>${escapeHtml(service.name)}</b> (${formatDuration(service.durationMin)})`,
    ].join("\n"),
    kb,
    edit
  );
}

export async function renderBookSelectDate(
  ctx: Context,
  barberId: string,
  serviceId: string,
  edit = false
): Promise<void> {
  const chatId = String(ctx.chat?.id ?? ctx.from?.id ?? "");
  await expireUnpaidBookings(barberId);

  const [barber, service] = await Promise.all([
    prisma.barber.findFirst({
      where: { id: barberId, isActive: true },
      select: { id: true, name: true, grade: true },
    }),
    prisma.service.findFirst({
      where: { id: serviceId, isActive: true },
      select: { id: true, name: true },
    }),
  ]);

  if (!barber || !service) {
    await renderBookSelectService(ctx, edit);
    return;
  }

  if (chatId) {
    await prisma.botSession.upsert({
      where: { telegramChatId: chatId },
      update: {
        state: "INLINE_BOOKING",
        draftBookingJson: {
          barberId: barber.id,
          serviceId: service.id,
        } as unknown as Prisma.InputJsonValue,
      },
      create: {
        telegramChatId: chatId,
        state: "INLINE_BOOKING",
        draftBookingJson: {
          barberId: barber.id,
          serviceId: service.id,
        } as unknown as Prisma.InputJsonValue,
      },
    });
  }

  const today = getTashkentTodayStr();
  const dateCandidates = Array.from({ length: 7 }, (_, i) =>
    addDaysToDateStr(today, i)
  );
  const results = await Promise.all(
    dateCandidates.map((dateStr) =>
      getAvailableSlotsForDate({ barberId: barber.id, serviceId: service.id, dateStr })
    )
  );

  const availableDays = results
    .map((res, idx) => ({ date: dateCandidates[idx], slotsCount: res.slots.length }))
    .filter((d) => d.slotsCount > 0);

  if (availableDays.length === 0) {
    const kb = new InlineKeyboard()
      .text("⬅️ Другой мастер", `book_svc:${service.id}`)
      .text("🤖 Подобрать с ИИ", "menu:ai")
      .row()
      .text("🏠 Главное меню", "menu:home");

    await sendOrEditHtml(
      ctx,
      [
        `У мастера <b>${escapeHtml(barber.name)}</b> нет свободных слотов на ближайшие 7 дней.`,
        "Выберите другого мастера или воспользуйтесь ИИ-ассистентом.",
      ].join("\n"),
      kb,
      edit
    );
    return;
  }

  const kb = new InlineKeyboard();
  availableDays.forEach((day, idx) => {
    kb.text(
      `📅 ${formatDateRuShort(day.date)} (${day.slotsCount})`,
      `book_date:${day.date}`
    );
    if (idx % 2 === 1 && idx < availableDays.length - 1) {
      kb.row();
    }
  });
  kb.row()
    .text("⬅️ К мастерам", `book_svc:${service.id}`)
    .text("🏠 Меню", "menu:home");

  await sendOrEditHtml(
    ctx,
    [
      "<b>📅 Шаг 3 из 4 — Выберите дату</b>",
      `Услуга: <b>${escapeHtml(service.name)}</b>`,
      `Мастер: <b>${escapeHtml(barber.name)}</b> (${escapeHtml(barber.grade)})`,
    ].join("\n"),
    kb,
    edit
  );
}

export async function renderBookSelectTime(
  ctx: Context,
  barberId: string,
  serviceId: string,
  dateStr: string,
  edit = false
): Promise<void> {
  const chatId = String(ctx.chat?.id ?? ctx.from?.id ?? "");
  await expireUnpaidBookings(barberId);

  const [barber, service, dayRes] = await Promise.all([
    prisma.barber.findFirst({
      where: { id: barberId, isActive: true },
      select: { id: true, name: true, grade: true },
    }),
    prisma.service.findFirst({
      where: { id: serviceId, isActive: true },
      select: { id: true, name: true },
    }),
    getAvailableSlotsForDate({ barberId, serviceId, dateStr }),
  ]);

  if (!barber || !service) {
    await renderBookSelectService(ctx, edit);
    return;
  }

  if (chatId) {
    await prisma.botSession.upsert({
      where: { telegramChatId: chatId },
      update: {
        state: "INLINE_BOOKING",
        draftBookingJson: {
          barberId: barber.id,
          serviceId: service.id,
          date: dateStr,
        } as unknown as Prisma.InputJsonValue,
      },
      create: {
        telegramChatId: chatId,
        state: "INLINE_BOOKING",
        draftBookingJson: {
          barberId: barber.id,
          serviceId: service.id,
          date: dateStr,
        } as unknown as Prisma.InputJsonValue,
      },
    });
  }

  if (dayRes.slots.length === 0) {
    const kb = new InlineKeyboard()
      .text("⬅️ К датам", `book_brb:${barber.id}`)
      .text("🏠 Меню", "menu:home");

    await sendOrEditHtml(
      ctx,
      `На <b>${formatDateRuLong(dateStr)}</b> свободных слотов больше нет. Выберите другую дату.`,
      kb,
      edit
    );
    return;
  }

  const kb = new InlineKeyboard();
  const visibleSlots = dayRes.slots.slice(0, 18);
  visibleSlots.forEach((slot, idx) => {
    kb.text(slot.time, `book_time:${slot.time}`);
    if (idx % 3 === 2 && idx < visibleSlots.length - 1) {
      kb.row();
    }
  });
  kb.row()
    .text("⬅️ К датам", `book_brb:${barber.id}`)
    .text("🏠 Меню", "menu:home");

  await sendOrEditHtml(
    ctx,
    [
      "<b>🕐 Шаг 4 из 4 — Выберите время (Ташкент)</b>",
      `Услуга: <b>${escapeHtml(service.name)}</b>`,
      `Мастер: <b>${escapeHtml(barber.name)}</b>`,
      `Дата: <b>${formatDateRuLong(dateStr)}</b>`,
      `Стоимость: <b>${formatUzs(dayRes.priceUzs)}</b>`,
    ].join("\n"),
    kb,
    edit
  );
}

export async function renderBookConfirmChoice(
  ctx: Context,
  barberId: string,
  serviceId: string,
  dateStr: string,
  time: string,
  edit = false
): Promise<void> {
  const chatId = String(ctx.chat?.id ?? ctx.from?.id ?? "");

  const [barber, terms] = await Promise.all([
    prisma.barber.findFirst({
      where: { id: barberId, isActive: true },
      select: { id: true, name: true, grade: true },
    }),
    resolveBarberServiceTerms(barberId, serviceId),
  ]);

  if (!barber) {
    await renderBookSelectService(ctx, edit);
    return;
  }

  if (chatId) {
    await prisma.botSession.upsert({
      where: { telegramChatId: chatId },
      update: {
        state: "INLINE_BOOKING",
        draftBookingJson: {
          barberId: barber.id,
          serviceId: terms.service.id,
          date: dateStr,
          time,
        } as unknown as Prisma.InputJsonValue,
      },
      create: {
        telegramChatId: chatId,
        state: "INLINE_BOOKING",
        draftBookingJson: {
          barberId: barber.id,
          serviceId: terms.service.id,
          date: dateStr,
          time,
        } as unknown as Prisma.InputJsonValue,
      },
    });
  }

  const kb = new InlineKeyboard()
    .text("💳 Оплатить онлайн (Paycom)", "book_confirm:paycom")
    .row()
    .text("🏛 Оплатить в салоне", "book_confirm:salon")
    .row()
    .text("⬅️ Другое время", `book_date:${dateStr}`)
    .text("❌ Отмена", "menu:home");

  await sendOrEditHtml(
    ctx,
    [
      "<b>Подтвердите запись</b>",
      "",
      `<b>Услуга:</b> ${escapeHtml(terms.service.name)} (${formatDuration(terms.durationMin)})`,
      `<b>Мастер:</b> ${escapeHtml(barber.name)} (${escapeHtml(barber.grade)})`,
      `<b>Дата и время:</b> ${formatDateRuLong(dateStr)}, ${time} (Ташкент)`,
      `<b>Стоимость:</b> ${formatUzs(terms.priceUzs)}`,
      `<b>Адрес:</b> ${escapeHtml(SHOP_INFO.address)}`,
      "",
      "Выберите способ оплаты:",
    ].join("\n"),
    kb,
    edit
  );
}

export async function renderMyBookings(ctx: Context): Promise<void> {
  const chatId = String(ctx.chat?.id ?? ctx.from?.id ?? "");
  const tgId = String(ctx.from?.id ?? chatId);

  await expireUnpaidBookings();

  const bookings = await prisma.booking.findMany({
    where: {
      status: { in: ["PENDING", "CONFIRMED"] },
      startsAt: { gte: new Date(Date.now() - 60 * 60_000) },
      client: {
        OR: [{ telegramChatId: chatId }, { telegramId: tgId }],
      },
    },
    include: {
      barber: { select: { name: true, grade: true } },
      service: { select: { name: true } },
    },
    orderBy: { startsAt: "asc" },
    take: 10,
  });

  if (bookings.length === 0) {
    const kb = new InlineKeyboard()
      .text("✂️ Записаться", "menu:book")
      .text("🤖 ИИ-ассистент", "menu:ai")
      .row()
      .text("🏠 Главное меню", "menu:home");

    await ctx.reply(
      "<b>📅 Мои записи</b>\n\nУ вас пока нет активных записей. Запишитесь прямо сейчас:",
      { parse_mode: "HTML", reply_markup: kb }
    );
    return;
  }

  for (const bk of bookings) {
    const dateStr = utcToTashkentDateStr(bk.startsAt);
    const timeStr = utcToTashkentTimeStr(bk.startsAt);
    const isPending = bk.status === "PENDING";
    const statusLabel = isPending ? "⏳ Ожидает оплаты" : "✅ Подтверждена";

    await ctx.reply(
      [
        `<b>${escapeHtml(bk.service.name)}</b> — ${statusLabel}`,
        `Мастер: ${escapeHtml(bk.barber.name)}`,
        `Время: ${formatDateRuLong(dateStr)}, ${timeStr} (Ташкент)`,
        `Стоимость: ${formatUzs(bk.priceUzs)}`,
      ].join("\n"),
      {
        parse_mode: "HTML",
        reply_markup: buildBookingActionsKeyboard(bk.id, isPending),
      }
    );
  }
}

export async function renderContacts(
  ctx: Context,
  edit = false
): Promise<void> {
  const appUrl = getAppUrl();
  const clock = getTashkentClock();
  const statusIcon = clock.isOpen ? "🟢" : "🌙";

  const text = [
    `<b>📍 ${escapeHtml(SHOP_INFO.name)}</b>`,
    `${escapeHtml(SHOP_INFO.city)}, ${escapeHtml(SHOP_INFO.address)}`,
    escapeHtml(SHOP_INFO.landmark),
    "",
    `${statusIcon} Сейчас: ${clock.timeString} (Ташкент) — ${clock.statusLabel}`,
    `<b>Режим работы:</b> ${escapeHtml(SHOP_INFO.workingHours)}`,
    `<b>Телефон:</b> ${escapeHtml(SHOP_INFO.phone)}`,
    `<b>Сайт:</b> ${escapeHtml(appUrl)}`,
  ].join("\n");

  await sendOrEditHtml(ctx, text, buildContactsInlineKeyboard(appUrl), edit);
}
