import type { Bot } from "grammy";
import prisma from "@/lib/db";
import { runBarberAiAgent } from "@/lib/ai/barber-agent";
import { formatUzs } from "@/lib/format";
import { SHOP_INFO } from "@/lib/mock-data";
import {
  formatDateRuLong,
  utcToTashkentDateStr,
  utcToTashkentTimeStr,
} from "@/lib/time";
import {
  buildBackToMenuKeyboard,
  buildBookingActionsKeyboard,
} from "./keyboards";
import { recordNotificationLog } from "./notifications";
import { handleReviewTextMessage } from "./reviews";
import {
  renderAiMode,
  renderBookSelectService,
  renderContacts,
  renderMainMenu,
  renderMyBookings,
} from "./views";

async function ensureTelegramClient(params: {
  telegramId: string;
  telegramChatId: string;
  telegramUsername?: string;
  name: string;
}) {
  const existing =
    (await prisma.client.findUnique({
      where: { telegramId: params.telegramId },
    })) ??
    (await prisma.client.findUnique({
      where: { telegramChatId: params.telegramChatId },
    }));

  if (existing) {
    return prisma.client.update({
      where: { id: existing.id },
      data: {
        telegramId: params.telegramId,
        telegramChatId: params.telegramChatId,
        ...(params.telegramUsername
          ? { telegramUsername: params.telegramUsername }
          : {}),
      },
    });
  }

  return prisma.client.create({
    data: {
      name: params.name,
      telegramId: params.telegramId,
      telegramChatId: params.telegramChatId,
      telegramUsername: params.telegramUsername ?? null,
    },
  });
}

export function registerBotCommands(bot: Bot): void {
  bot.command("start", async (ctx) => {
    const chatId = String(ctx.chat.id);
    const tgId = String(ctx.from?.id ?? ctx.chat.id);
    const fullName =
      [ctx.from?.first_name, ctx.from?.last_name].filter(Boolean).join(" ") ||
      "Гость";
    const username = ctx.from?.username;

    const tgClient = await ensureTelegramClient({
      telegramId: tgId,
      telegramChatId: chatId,
      telegramUsername: username,
      name: fullName,
    });

    const payload = typeof ctx.match === "string" ? ctx.match.trim() : "";
    if (payload.startsWith("booking_")) {
      const publicToken = payload.slice("booking_".length).trim();
      const booking = await prisma.booking.findUnique({
        where: { publicToken },
        include: {
          barber: { select: { name: true, grade: true } },
          service: { select: { name: true } },
          client: { select: { id: true, phone: true, telegramId: true } },
        },
      });

      if (booking) {
        // Привязываем веб-запись к Telegram-клиенту без нарушения unique-ограничений
        if (booking.client.id !== tgClient.id) {
          await prisma.booking.update({
            where: { id: booking.id },
            data: { clientId: tgClient.id },
          });
          if (!tgClient.phone && booking.client.phone) {
            await prisma.client
              .update({
                where: { id: tgClient.id },
                data: { phone: booking.client.phone },
              })
              .catch(() => {
                // Игнорируем если номер уже занят другим профилем
              });
          }
        }

        const dateStr = utcToTashkentDateStr(booking.startsAt);
        const timeStr = utcToTashkentTimeStr(booking.startsAt);

        await ctx.reply(
          [
            "<b>Напоминания подключены!</b>",
            "",
            `<b>Услуга:</b> ${booking.service.name}`,
            `<b>Мастер:</b> ${booking.barber.name} (${booking.barber.grade})`,
            `<b>Дата и время:</b> ${formatDateRuLong(dateStr)}, ${timeStr} (Ташкент)`,
            `<b>Стоимость:</b> ${formatUzs(booking.priceUzs)}`,
            `<b>Адрес:</b> ${SHOP_INFO.address}`,
            "",
            "Мы напомним вам за 24 часа и за 1 час до визита.",
          ].join("\n"),
          {
            parse_mode: "HTML",
            reply_markup: buildBookingActionsKeyboard(
              booking.id,
              booking.status === "PENDING"
            ),
          }
        );

        await recordNotificationLog({
          bookingId: booking.id,
          type: "BOOKING_CREATED",
          recipientChatId: chatId,
          status: "SENT",
        });

        await renderMainMenu(ctx, false);
        return;
      }
    }

    await renderMainMenu(ctx, false);
  });

  bot.command("menu", async (ctx) => {
    await renderMainMenu(ctx, false);
  });

  bot.command("book", async (ctx) => {
    await renderBookSelectService(ctx, false);
  });

  bot.command("ai", async (ctx) => {
    await renderAiMode(ctx, false);
  });

  bot.command("bookings", async (ctx) => {
    await renderMyBookings(ctx);
  });

  bot.command("contacts", async (ctx) => {
    await renderContacts(ctx, false);
  });

  // Совместимость со старыми reply-клавиатурами в уже открытых чатах
  bot.hears("✂️ Записаться", async (ctx) => {
    await renderBookSelectService(ctx, false);
  });

  bot.hears("🤖 Записаться с ИИ", async (ctx) => {
    await renderAiMode(ctx, false);
  });

  bot.hears("📅 Мои записи", async (ctx) => {
    await renderMyBookings(ctx);
  });

  bot.hears("📍 Контакты", async (ctx) => {
    await renderContacts(ctx, false);
  });

  bot.on("message:text", async (ctx) => {
    const text = ctx.message.text.trim();
    if (text.startsWith("/")) return;

    const handledReview = await handleReviewTextMessage(ctx, text);
    if (handledReview) return;

    await ctx.replyWithChatAction("typing").catch(() => {});

    const fullName =
      [ctx.from?.first_name, ctx.from?.last_name].filter(Boolean).join(" ") ||
      "Гость";

    const result = await runBarberAiAgent({
      telegramId: String(ctx.from?.id ?? ctx.chat.id),
      telegramChatId: String(ctx.chat.id),
      telegramUsername: ctx.from?.username,
      clientName: fullName,
      userText: text,
    });

    await ctx.reply(result.text, {
      reply_markup: result.replyMarkup ?? buildBackToMenuKeyboard(),
    });
  });
}
