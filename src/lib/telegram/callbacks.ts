import { Prisma } from "@prisma/client";
import type { Bot, Context } from "grammy";
import { InlineKeyboard } from "grammy";
import prisma from "@/lib/db";
import {
  buildAiAlternativesKeyboard,
  buildPendingPaymentKeyboard,
  readDraftBooking,
  runBarberAiAgent,
} from "@/lib/ai/barber-agent";
import { findBookingAlternatives } from "@/lib/booking/alternatives";
import {
  BookingConflictError,
  BookingNotFoundError,
  BookingValidationError,
  ScheduleUnavailableError,
} from "@/lib/booking/errors";
import {
  cancelBooking,
  createBooking,
  expireUnpaidBookings,
  rescheduleBooking,
} from "@/lib/booking/service";
import {
  findNextAvailableSlots,
  getAvailableSlotsForDate,
} from "@/lib/booking/slots";
import { formatUzs } from "@/lib/format";
import { SHOP_INFO } from "@/lib/mock-data";
import {
  formatDateRuLong,
  formatDateRuShort,
  isValidDateStr,
  isValidTimeStr,
  utcToTashkentDateStr,
  utcToTashkentTimeStr,
} from "@/lib/time";
import {
  buildBackToMenuKeyboard,
  buildBookingActionsKeyboard,
} from "./keyboards";
import {
  notifyBookingCancelled,
  notifyBookingCreated,
  notifyBookingRescheduled,
} from "./notifications";
import { sendPaycomInvoice } from "./payments";
import { handleReviewRateCallback, handleReviewSkipCallback } from "./reviews";
import {
  renderAiMode,
  renderBarberProfile,
  renderBarbersList,
  renderBookConfirmChoice,
  renderBookSelectBarber,
  renderBookSelectDate,
  renderBookSelectService,
  renderBookSelectTime,
  renderCategoryServices,
  renderContacts,
  renderMainMenu,
  renderMyBookings,
  renderServicesCategories,
} from "./views";

async function createAiPendingBookingFromCallback(params: {
  ctx: Context;
  chatId: string;
  tgId: string;
  barberId: string;
  serviceId: string;
  dateStr: string;
  time: string;
}) {
  const { ctx, chatId, tgId, barberId, serviceId, dateStr, time } = params;
  const fullName =
    [ctx.from?.first_name, ctx.from?.last_name].filter(Boolean).join(" ") ||
    "Гость Telegram";

  await expireUnpaidBookings();

  try {
    const booking = await createBooking({
      barberId,
      serviceId,
      dateStr,
      time,
      clientName: fullName,
      source: "TELEGRAM_AI_BOT",
      paymentRequired: true,
      telegramId: tgId,
      telegramChatId: chatId,
      telegramUsername: ctx.from?.username ?? null,
    });

    const bkDate = utcToTashkentDateStr(booking.startsAt);
    const bkTime = utcToTashkentTimeStr(booking.startsAt);

    await prisma.botSession.upsert({
      where: { telegramChatId: chatId },
      update: {
        state: "AWAITING_PAYMENT",
        draftBookingJson: {
          barberId: booking.barber.id,
          serviceId: booking.service.id,
          date: bkDate,
          time: bkTime,
          pendingBookingId: booking.id,
        } as Prisma.InputJsonValue,
      },
      create: {
        telegramChatId: chatId,
        state: "AWAITING_PAYMENT",
        draftBookingJson: {
          barberId: booking.barber.id,
          serviceId: booking.service.id,
          date: bkDate,
          time: bkTime,
          pendingBookingId: booking.id,
        } as Prisma.InputJsonValue,
      },
    });

    await ctx.answerCallbackQuery({ text: "Слот забронирован на 15 минут" });
    await ctx.reply(
      [
        "<b>Предварительная запись создана!</b>",
        "",
        `<b>Услуга:</b> ${booking.service.name}`,
        `<b>Мастер:</b> ${booking.barber.name} (${booking.barber.grade})`,
        `<b>Дата и время:</b> ${formatDateRuLong(bkDate)}, ${bkTime} (Ташкент)`,
        `<b>Стоимость:</b> ${formatUzs(booking.priceUzs)}`,
        "",
        "Слот удерживается 15 минут. Для подтверждения оплатите через Paycom:",
      ].join("\n"),
      {
        parse_mode: "HTML",
        reply_markup: buildPendingPaymentKeyboard(booking.id),
      }
    );
  } catch (err) {
    if (
      err instanceof BookingConflictError ||
      err instanceof ScheduleUnavailableError
    ) {
      const alternatives = await findBookingAlternatives({
        barberId,
        serviceId,
        dateStr,
        preferredTime: time,
      });
      const updatedDraft = {
        barberId,
        serviceId,
        date: dateStr,
        time,
        altBarbers: alternatives.otherBarbersSameTime.slice(0, 3).map((b) => ({
          barberId: b.barberId,
          barberName: b.barberName,
          time: b.time,
          priceUzs: b.priceUzs,
        })),
      };

      await prisma.botSession.upsert({
        where: { telegramChatId: chatId },
        update: {
          state: "AI_CHAT",
          draftBookingJson: updatedDraft as unknown as Prisma.InputJsonValue,
        },
        create: {
          telegramChatId: chatId,
          state: "AI_CHAT",
          draftBookingJson: updatedDraft as unknown as Prisma.InputJsonValue,
        },
      });

      await ctx.answerCallbackQuery({
        text: "Этот слот недоступен. Выберите альтернативу.",
        show_alert: true,
      });
      const kb = buildAiAlternativesKeyboard(alternatives, updatedDraft);
      await ctx.reply(
        `${err.message}\n\nВыберите другое свободное время, дату или мастера:`,
        kb ? { reply_markup: kb } : undefined
      );
      return;
    }
    throw err;
  }
}

export function registerBotCallbacks(bot: Bot): void {
  bot.on("callback_query:data", async (ctx) => {
    const data = ctx.callbackQuery.data;
    const chatId = String(ctx.chat?.id ?? ctx.from.id);
    const tgId = String(ctx.from.id);

    try {
      // Навигация главного inline-меню
      if (data === "menu:home") {
        await ctx.answerCallbackQuery();
        await renderMainMenu(ctx, true);
        return;
      }
      if (data === "menu:book") {
        await ctx.answerCallbackQuery();
        await renderBookSelectService(ctx, true);
        return;
      }
      if (data === "menu:ai") {
        await ctx.answerCallbackQuery();
        await renderAiMode(ctx, true);
        return;
      }
      if (data === "menu:barbers") {
        await ctx.answerCallbackQuery();
        await renderBarbersList(ctx, true);
        return;
      }
      if (data === "menu:services") {
        await ctx.answerCallbackQuery();
        await renderServicesCategories(ctx, true);
        return;
      }
      if (data === "menu:bookings") {
        await ctx.answerCallbackQuery();
        await renderMyBookings(ctx);
        return;
      }
      if (data === "menu:contacts") {
        await ctx.answerCallbackQuery();
        await renderContacts(ctx, true);
        return;
      }
      if (data === "menu:location") {
        await ctx.answerCallbackQuery();
        await ctx.replyWithLocation(SHOP_INFO.lat, SHOP_INFO.lng);
        return;
      }

      // Просмотр категорий услуг и профилей мастеров
      if (data.startsWith("info_cat:")) {
        const categoryId = data.slice("info_cat:".length);
        await ctx.answerCallbackQuery();
        await renderCategoryServices(ctx, categoryId, true);
        return;
      }
      if (data.startsWith("info_barber:")) {
        const barberId = data.slice("info_barber:".length);
        await ctx.answerCallbackQuery();
        await renderBarberProfile(ctx, barberId, true);
        return;
      }

      // Пошаговая inline-запись прямо в чате
      if (data.startsWith("book_pick_barber:")) {
        const barberId = data.slice("book_pick_barber:".length);
        await ctx.answerCallbackQuery();
        await renderBookSelectService(ctx, true, barberId);
        return;
      }
      if (data.startsWith("book_svc:")) {
        const serviceId = data.slice("book_svc:".length);
        await ctx.answerCallbackQuery();
        await renderBookSelectBarber(ctx, serviceId, true);
        return;
      }
      if (data.startsWith("book_brb:")) {
        const barberId = data.slice("book_brb:".length);
        const session = await prisma.botSession.findUnique({
          where: { telegramChatId: chatId },
        });
        const draft = readDraftBooking(session?.draftBookingJson);
        if (!draft.serviceId) {
          await ctx.answerCallbackQuery({
            text: "Сначала выберите услугу",
            show_alert: true,
          });
          await renderBookSelectService(ctx, true);
          return;
        }
        await ctx.answerCallbackQuery();
        await renderBookSelectDate(ctx, barberId, draft.serviceId, true);
        return;
      }
      if (data.startsWith("book_date:")) {
        const dateStr = data.slice("book_date:".length);
        const session = await prisma.botSession.findUnique({
          where: { telegramChatId: chatId },
        });
        const draft = readDraftBooking(session?.draftBookingJson);
        if (!draft.barberId || !draft.serviceId || !isValidDateStr(dateStr)) {
          await ctx.answerCallbackQuery({
            text: "Сессия записи устарела. Начните заново.",
            show_alert: true,
          });
          await renderBookSelectService(ctx, true);
          return;
        }
        await ctx.answerCallbackQuery();
        await renderBookSelectTime(
          ctx,
          draft.barberId,
          draft.serviceId,
          dateStr,
          true
        );
        return;
      }
      if (data.startsWith("book_time:")) {
        const time = data.slice("book_time:".length);
        const session = await prisma.botSession.findUnique({
          where: { telegramChatId: chatId },
        });
        const draft = readDraftBooking(session?.draftBookingJson);
        if (
          !draft.barberId ||
          !draft.serviceId ||
          !draft.date ||
          !isValidTimeStr(time)
        ) {
          await ctx.answerCallbackQuery({
            text: "Сессия записи устарела. Начните заново.",
            show_alert: true,
          });
          await renderBookSelectService(ctx, true);
          return;
        }
        await ctx.answerCallbackQuery();
        await renderBookConfirmChoice(
          ctx,
          draft.barberId,
          draft.serviceId,
          draft.date,
          time,
          true
        );
        return;
      }
      if (data === "book_confirm:paycom" || data === "book_confirm:salon") {
        const isPaycom = data === "book_confirm:paycom";
        const session = await prisma.botSession.findUnique({
          where: { telegramChatId: chatId },
        });
        const draft = readDraftBooking(session?.draftBookingJson);

        if (!draft.barberId || !draft.serviceId || !draft.date || !draft.time) {
          await ctx.answerCallbackQuery({
            text: "Сессия записи устарела. Начните заново.",
            show_alert: true,
          });
          await renderBookSelectService(ctx, true);
          return;
        }

        const fullName =
          [ctx.from?.first_name, ctx.from?.last_name]
            .filter(Boolean)
            .join(" ") || "Гость Telegram";

        await expireUnpaidBookings();

        try {
          const booking = await createBooking({
            barberId: draft.barberId,
            serviceId: draft.serviceId,
            dateStr: draft.date,
            time: draft.time,
            clientName: fullName,
            source: isPaycom ? "TELEGRAM_AI_BOT" : "TELEGRAM_MINI_APP",
            paymentRequired: isPaycom,
            telegramId: tgId,
            telegramChatId: chatId,
            telegramUsername: ctx.from?.username ?? null,
          });

          const bkDate = utcToTashkentDateStr(booking.startsAt);
          const bkTime = utcToTashkentTimeStr(booking.startsAt);

          if (isPaycom) {
            await prisma.botSession.upsert({
              where: { telegramChatId: chatId },
              update: {
                state: "AWAITING_PAYMENT",
                draftBookingJson: {
                  barberId: booking.barber.id,
                  serviceId: booking.service.id,
                  date: bkDate,
                  time: bkTime,
                  pendingBookingId: booking.id,
                } as unknown as Prisma.InputJsonValue,
              },
              create: {
                telegramChatId: chatId,
                state: "AWAITING_PAYMENT",
                draftBookingJson: {
                  barberId: booking.barber.id,
                  serviceId: booking.service.id,
                  date: bkDate,
                  time: bkTime,
                  pendingBookingId: booking.id,
                } as unknown as Prisma.InputJsonValue,
              },
            });

            await ctx.answerCallbackQuery({
              text: "Слот удержан на 15 минут",
            });
            await ctx.reply(
              [
                "<b>Предварительная запись создана!</b>",
                "",
                `<b>Услуга:</b> ${booking.service.name}`,
                `<b>Мастер:</b> ${booking.barber.name} (${booking.barber.grade})`,
                `<b>Дата и время:</b> ${formatDateRuLong(bkDate)}, ${bkTime} (Ташкент)`,
                `<b>Стоимость:</b> ${formatUzs(booking.priceUzs)}`,
                "",
                "Слот удерживается 15 минут до оплаты через Paycom.",
              ].join("\n"),
              {
                parse_mode: "HTML",
                reply_markup: buildPendingPaymentKeyboard(booking.id),
              }
            );
            await sendPaycomInvoice(ctx, booking.id);
          } else {
            await prisma.botSession.upsert({
              where: { telegramChatId: chatId },
              update: {
                state: "IDLE",
                draftBookingJson: Prisma.JsonNull,
              },
              create: {
                telegramChatId: chatId,
                state: "IDLE",
                draftBookingJson: Prisma.JsonNull,
              },
            });

            await ctx.answerCallbackQuery({ text: "Вы успешно записаны!" });
            await ctx.reply(
              [
                "<b>✅ Запись подтверждена!</b>",
                "",
                `<b>Услуга:</b> ${booking.service.name}`,
                `<b>Мастер:</b> ${booking.barber.name} (${booking.barber.grade})`,
                `<b>Дата и время:</b> ${formatDateRuLong(bkDate)}, ${bkTime} (Ташкент)`,
                `<b>Стоимость:</b> ${formatUzs(booking.priceUzs)} (оплата в салоне)`,
                `<b>Адрес:</b> ${SHOP_INFO.address}`,
                "",
                "Мы напомним вам за 24 часа и за 1 час до визита.",
              ].join("\n"),
              {
                parse_mode: "HTML",
                reply_markup: buildBookingActionsKeyboard(booking.id, false),
              }
            );
            void notifyBookingCreated(booking.id);
          }
        } catch (err) {
          if (
            err instanceof BookingConflictError ||
            err instanceof ScheduleUnavailableError
          ) {
            await ctx.answerCallbackQuery({
              text: "Этот слот уже заняли. Выберите другое время.",
              show_alert: true,
            });
            await renderBookSelectTime(
              ctx,
              draft.barberId,
              draft.serviceId,
              draft.date,
              true
            );
            return;
          }
          throw err;
        }
        return;
      }

      // Быстрые кнопки ИИ-ассистента
      if (data.startsWith("ai_quick:")) {
        const preset = data.slice("ai_quick:".length);
        const promptMap: Record<string, string> = {
          today:
            "Найди ближайшее свободное окно на мужскую стрижку сегодня. Покажи мастеров и время.",
          tomorrow:
            "Какие есть свободные слоты завтра днём (с 12:00 до 18:00) на мужскую стрижку?",
          services:
            "Кратко перечисли основные услуги с ценами и наших мастеров.",
        };
        const userText = promptMap[preset];
        if (!userText) {
          await ctx.answerCallbackQuery();
          return;
        }

        await ctx.answerCallbackQuery({ text: "Подбираю варианты…" });
        await ctx.replyWithChatAction("typing").catch(() => {});

        const fullName =
          [ctx.from?.first_name, ctx.from?.last_name]
            .filter(Boolean)
            .join(" ") || "Гость";

        const result = await runBarberAiAgent({
          telegramId: tgId,
          telegramChatId: chatId,
          telegramUsername: ctx.from?.username,
          clientName: fullName,
          userText,
        });

        await ctx.reply(result.text, {
          reply_markup: result.replyMarkup ?? buildBackToMenuKeyboard(),
        });
        return;
      }

      // Подтверждение визита из напоминания за 24ч
      if (data.startsWith("bk_confirm:")) {
        const bookingId = data.slice("bk_confirm:".length);
        const updated = await prisma.booking.updateMany({
          where: {
            id: bookingId,
            status: { in: ["PENDING", "CONFIRMED"] },
            client: {
              OR: [{ telegramChatId: chatId }, { telegramId: tgId }],
            },
          },
          data: { confirmedByClientAt: new Date() },
        });

        if (updated.count === 0) {
          await ctx.answerCallbackQuery({ text: "Запись уже неактивна" });
          return;
        }

        await ctx.answerCallbackQuery({ text: "Визит подтверждён! Ждём вас." });
        await ctx.reply("Спасибо! Ваш визит подтверждён. До встречи в NOIR ATELIER.");
        return;
      }

      // Отмена записи
      if (data.startsWith("bk_cancel:")) {
        const bookingId = data.slice("bk_cancel:".length);
        await cancelBooking({
          bookingId,
          reason: "Отменено клиентом в Telegram",
          actor: { type: "TELEGRAM", telegramId: tgId, telegramChatId: chatId },
        });
        void notifyBookingCancelled(bookingId);

        await ctx.answerCallbackQuery({ text: "Запись отменена" });
        await ctx.reply("Ваша запись отменена. Слот освобождён.");
        return;
      }

      // Выбор нового слота для переноса
      if (data.startsWith("bk_resched:")) {
        const bookingId = data.slice("bk_resched:".length);
        const booking = await prisma.booking.findFirst({
          where: {
            id: bookingId,
            status: { in: ["PENDING", "CONFIRMED"] },
            client: {
              OR: [{ telegramChatId: chatId }, { telegramId: tgId }],
            },
          },
          select: { id: true, barberId: true, serviceId: true },
        });

        if (!booking) {
          await ctx.answerCallbackQuery({ text: "Запись не найдена" });
          return;
        }

        const next = await findNextAvailableSlots({
          barberId: booking.barberId,
          serviceId: booking.serviceId,
          daysAhead: 7,
          limit: 6,
        });

        if (next.slots.length === 0) {
          await ctx.answerCallbackQuery({ text: "Нет свободных слотов на 7 дней" });
          return;
        }

        const kb = new InlineKeyboard();
        next.slots.forEach((slot, idx) => {
          kb.text(
            `${formatDateRuShort(slot.date)} · ${slot.time}`,
            `bk_resched_slot:${booking.id}:${slot.date}:${slot.time}`
          );
          if (idx % 2 === 1) kb.row();
        });

        await ctx.answerCallbackQuery();
        await ctx.reply("Выберите новое свободное время:", {
          reply_markup: kb,
        });
        return;
      }

      // Применение переноса
      if (data.startsWith("bk_resched_slot:")) {
        const parts = data.split(":");
        const bookingId = parts[1] ?? "";
        const newDate = parts[2] ?? "";
        const hh = parts[3] ?? "";
        const mm = parts[4] ?? "";
        const newTime = `${hh}:${mm}`;

        try {
          const updated = await rescheduleBooking({
            bookingId,
            newDateStr: newDate,
            newTime,
            actor: {
              type: "TELEGRAM",
              telegramId: tgId,
              telegramChatId: chatId,
            },
          });
          void notifyBookingRescheduled(updated.id);

          await ctx.answerCallbackQuery({ text: "Запись перенесена!" });
          await ctx.reply(
            `Запись перенесена на ${formatDateRuShort(
              utcToTashkentDateStr(updated.startsAt)
            )}, ${utcToTashkentTimeStr(updated.startsAt)} (Ташкент).`
          );
        } catch (err) {
          if (err instanceof BookingConflictError) {
            await ctx.answerCallbackQuery({
              text: "Этот слот только что заняли. Выберите другой.",
              show_alert: true,
            });
            return;
          }
          throw err;
        }
        return;
      }

      // Оценка в отзыве
      if (data.startsWith("rev_rate:")) {
        const [, bookingId = "", ratingStr = "0"] = data.split(":");
        await handleReviewRateCallback(ctx, bookingId, Number(ratingStr));
        return;
      }

      // Пропуск текстового комментария к отзыву
      if (data.startsWith("rev_skip:")) {
        const bookingId = data.slice("rev_skip:".length);
        await handleReviewSkipCallback(ctx, bookingId);
        return;
      }

      // ИИ-подбор: выбор конкретного слота (ai_slot:<date>:<HH:mm> или legacy ai_slot:<barberId>:<serviceId>:<date>:<HH:mm>)
      if (data.startsWith("ai_slot:")) {
        const parts = data.split(":");
        let barberId = "";
        let serviceId = "";
        let dateStr = "";
        let time = "";

        if (parts.length === 4) {
          const session = await prisma.botSession.findUnique({
            where: { telegramChatId: chatId },
          });
          const draft = readDraftBooking(session?.draftBookingJson);
          barberId = draft.barberId ?? "";
          serviceId = draft.serviceId ?? "";
          dateStr = parts[1] ?? "";
          time = `${parts[2] ?? ""}:${parts[3] ?? ""}`;
        } else if (parts.length === 6) {
          barberId = parts[1] ?? "";
          serviceId = parts[2] ?? "";
          dateStr = parts[3] ?? "";
          time = `${parts[4] ?? ""}:${parts[5] ?? ""}`;
        }

        if (
          !barberId ||
          !serviceId ||
          !isValidDateStr(dateStr) ||
          !isValidTimeStr(time)
        ) {
          await ctx.answerCallbackQuery({
            text: "Черновик устарел. Напишите ИИ-агенту заново.",
            show_alert: true,
          });
          return;
        }

        await createAiPendingBookingFromCallback({
          ctx,
          chatId,
          tgId,
          barberId,
          serviceId,
          dateStr,
          time,
        });
        return;
      }

      // ИИ-подбор: выбор другого дня у этого же мастера
      if (data.startsWith("ai_day:")) {
        const dateStr = data.slice("ai_day:".length);
        if (!isValidDateStr(dateStr)) {
          await ctx.answerCallbackQuery({ text: "Некорректная дата" });
          return;
        }

        const session = await prisma.botSession.findUnique({
          where: { telegramChatId: chatId },
        });
        const draft = readDraftBooking(session?.draftBookingJson);

        if (!draft.barberId || !draft.serviceId) {
          await ctx.answerCallbackQuery({
            text: "Черновик устарел. Напишите ИИ-агенту заново.",
            show_alert: true,
          });
          return;
        }

        await expireUnpaidBookings(draft.barberId);
        const dayRes = await getAvailableSlotsForDate({
          barberId: draft.barberId,
          serviceId: draft.serviceId,
          dateStr,
        });

        if (dayRes.slots.length === 0) {
          await ctx.answerCallbackQuery({
            text: "На эту дату уже нет свободных слотов",
            show_alert: true,
          });
          return;
        }

        await prisma.botSession.update({
          where: { telegramChatId: chatId },
          data: {
            state: "AI_CHAT",
            draftBookingJson: {
              ...draft,
              date: dateStr,
            } as unknown as Prisma.InputJsonValue,
          },
        });

        const kb = new InlineKeyboard();
        const times = dayRes.slots.slice(0, 8);
        times.forEach((slot, idx) => {
          kb.text(slot.time, `ai_slot:${dateStr}:${slot.time}`);
          if (idx % 2 === 1 && idx < times.length - 1) kb.row();
        });
        kb.row().text("❌ Отменить подбор", "ai_cancel_draft");

        await ctx.answerCallbackQuery();
        await ctx.reply(
          `Свободное время на ${formatDateRuLong(dateStr)} (Ташкент):`,
          { reply_markup: kb }
        );
        return;
      }

      // ИИ-подбор: выбор альтернативного мастера из draft.altBarbers
      if (data.startsWith("ai_barber:")) {
        const idx = Number(data.slice("ai_barber:".length));
        const session = await prisma.botSession.findUnique({
          where: { telegramChatId: chatId },
        });
        const draft = readDraftBooking(session?.draftBookingJson);
        const chosen =
          Number.isInteger(idx) && idx >= 0 ? draft.altBarbers?.[idx] : undefined;

        if (!chosen || !draft.serviceId || !draft.date) {
          await ctx.answerCallbackQuery({
            text: "Вариант устарел. Напишите ИИ-агенту заново.",
            show_alert: true,
          });
          return;
        }

        await createAiPendingBookingFromCallback({
          ctx,
          chatId,
          tgId,
          barberId: chosen.barberId,
          serviceId: draft.serviceId,
          dateStr: draft.date,
          time: chosen.time,
        });
        return;
      }

      // ИИ-подбор: запуск оплаты через Paycom
      if (data.startsWith("ai_pay:")) {
        const bookingId = data.slice("ai_pay:".length);
        await ctx.answerCallbackQuery();
        await sendPaycomInvoice(ctx, bookingId);
        return;
      }

      // ИИ-подбор: отмена черновика и неоплаченной брони
      if (data === "ai_cancel_draft") {
        const session = await prisma.botSession.findUnique({
          where: { telegramChatId: chatId },
        });
        const draft = readDraftBooking(session?.draftBookingJson);

        if (draft.pendingBookingId) {
          try {
            await cancelBooking({
              bookingId: draft.pendingBookingId,
              reason: "Отменено клиентом до оплаты",
              actor: {
                type: "TELEGRAM",
                telegramId: tgId,
                telegramChatId: chatId,
              },
            });
          } catch (err) {
            if (
              !(err instanceof BookingNotFoundError) &&
              !(err instanceof BookingValidationError)
            ) {
              throw err;
            }
          }
        }

        await prisma.botSession.upsert({
          where: { telegramChatId: chatId },
          update: {
            state: "IDLE",
            draftBookingJson: Prisma.JsonNull,
          },
          create: {
            telegramChatId: chatId,
            state: "IDLE",
            draftBookingJson: Prisma.JsonNull,
          },
        });

        await ctx.answerCallbackQuery({ text: "Отменено" });
        await ctx.reply(
          draft.pendingBookingId
            ? "Предварительная бронь отменена, слот освобождён."
            : "Подбор записи отменён."
        );
        return;
      }

      await ctx.answerCallbackQuery();
    } catch (err) {
      console.error("Telegram callback error:", err);
      await ctx.answerCallbackQuery({
        text: "Произошла ошибка. Попробуйте ещё раз.",
      });
    }
  });
}
