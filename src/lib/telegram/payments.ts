import { Prisma } from "@prisma/client";
import type { Bot, Context } from "grammy";
import prisma from "@/lib/db";
import { expireUnpaidBookings } from "@/lib/booking/service";
import { formatUzs } from "@/lib/format";
import { SHOP_INFO } from "@/lib/mock-data";
import {
  formatDateRuLong,
  utcToTashkentDateStr,
  utcToTashkentTimeStr,
} from "@/lib/time";
import { buildBookingActionsKeyboard } from "./keyboards";
import { notifyBookingCreated } from "./notifications";

const PAYCOM_PAYLOAD_PREFIX = "booking:";

export function getPaycomProviderToken(): string | null {
  const raw = process.env.PAYCOM_PROVIDER_TOKEN?.trim();
  if (!raw) return null;
  if (
    raw === "123456:TEST:xxxx" ||
    raw.startsWith("your-") ||
    raw.includes(":xxxx")
  ) {
    return null;
  }
  return raw;
}

export function isPaycomConfigured(): boolean {
  return getPaycomProviderToken() !== null;
}

export async function sendPaycomInvoice(
  ctx: Context,
  bookingId: string
): Promise<boolean> {
  const chatId = String(ctx.chat?.id ?? ctx.from?.id ?? "");
  const tgId = String(ctx.from?.id ?? chatId);

  await expireUnpaidBookings();

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      barber: { select: { name: true, grade: true } },
      service: { select: { name: true } },
      client: { select: { telegramId: true, telegramChatId: true } },
    },
  });

  if (!booking) {
    await ctx.reply("Запись не найдена или уже удалена.");
    return false;
  }

  const belongsToUser =
    booking.client.telegramChatId === chatId ||
    booking.client.telegramId === tgId;
  if (!belongsToUser) {
    await ctx.reply("Эта запись принадлежит другому пользователю.");
    return false;
  }

  if (booking.status === "CONFIRMED") {
    await ctx.reply("Эта запись уже подтверждена и оплачена.");
    return false;
  }

  if (booking.status !== "PENDING") {
    await ctx.reply("Срок удержания брони истёк или запись была отменена. Создайте новую запись.");
    return false;
  }

  if (booking.paymentExpiresAt && booking.paymentExpiresAt <= new Date()) {
    await expireUnpaidBookings(booking.barberId);
    await ctx.reply("Время на оплату (15 минут) истекло, слот освобождён. Пожалуйста, выберите время заново.");
    return false;
  }

  const providerToken = getPaycomProviderToken();
  if (!providerToken) {
    await ctx.reply(
      [
        "⚠️ Онлайн-оплата Paycom.Uz пока не настроена на сервере (в .env не задан рабочий PAYCOM_PROVIDER_TOKEN).",
        "",
        `Ваша предварительная бронь #${booking.id.slice(-6)} удерживается до истечения 15 минут. После подключения Paycom здесь появится счёт на оплату ${formatUzs(booking.priceUzs)}.`,
      ].join("\n")
    );
    return false;
  }

  const dateStr = utcToTashkentDateStr(booking.startsAt);
  const timeStr = utcToTashkentTimeStr(booking.startsAt);
  const amountTiyin = Math.round(booking.priceUzs * 100);

  const title = `${booking.service.name} — ${SHOP_INFO.name}`.slice(0, 32);
  const description = [
    `Мастер: ${booking.barber.name} (${booking.barber.grade})`,
    `Дата: ${formatDateRuLong(dateStr)}, ${timeStr} (Ташкент)`,
    `Оплата удерживает вашу запись в ${SHOP_INFO.name}.`,
  ]
    .join("\n")
    .slice(0, 255);

  try {
    await ctx.replyWithInvoice(
      title,
      description,
      `${PAYCOM_PAYLOAD_PREFIX}${booking.id}`,
      "UZS",
      [
        {
          label: booking.service.name.slice(0, 32),
          amount: amountTiyin,
        },
      ],
      {
        provider_token: providerToken,
      }
    );
    return true;
  } catch (err) {
    console.error("Failed to send Paycom invoice:", err);
    await ctx.reply(
      "Не удалось выставить счёт Paycom. Проверьте корректность PAYCOM_PROVIDER_TOKEN или попробуйте позже."
    );
    return false;
  }
}

export async function handlePreCheckoutQuery(ctx: Context): Promise<void> {
  const query = ctx.preCheckoutQuery;
  if (!query) return;

  try {
    if (!query.invoice_payload.startsWith(PAYCOM_PAYLOAD_PREFIX)) {
      await ctx.answerPreCheckoutQuery(false, {
        error_message: "Неизвестный тип платежа.",
      });
      return;
    }

    const bookingId = query.invoice_payload.slice(PAYCOM_PAYLOAD_PREFIX.length);
    if (query.currency !== "UZS") {
      await ctx.answerPreCheckoutQuery(false, {
        error_message: "Некорректная валюта платежа (ожидается UZS).",
      });
      return;
    }

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      select: {
        id: true,
        status: true,
        priceUzs: true,
        paymentExpiresAt: true,
        payments: {
          where: { status: "PAID" },
          select: { id: true },
          take: 1,
        },
      },
    });

    if (!booking) {
      await ctx.answerPreCheckoutQuery(false, {
        error_message: "Бронь не найдена.",
      });
      return;
    }

    if (booking.payments.length > 0 || booking.status === "CONFIRMED") {
      await ctx.answerPreCheckoutQuery(false, {
        error_message: "Эта запись уже оплачена.",
      });
      return;
    }

    if (booking.status !== "PENDING") {
      await ctx.answerPreCheckoutQuery(false, {
        error_message: "Бронь уже отменена или недействительна.",
      });
      return;
    }

    if (booking.paymentExpiresAt && booking.paymentExpiresAt <= new Date()) {
      await ctx.answerPreCheckoutQuery(false, {
        error_message: "Время на оплату (15 минут) истекло. Слот освобождён.",
      });
      return;
    }

    const expectedTiyin = Math.round(booking.priceUzs * 100);
    if (query.total_amount !== expectedTiyin) {
      await ctx.answerPreCheckoutQuery(false, {
        error_message: "Сумма платежа не совпадает со стоимостью услуги.",
      });
      return;
    }

    await ctx.answerPreCheckoutQuery(true);
  } catch (err) {
    console.error("pre_checkout_query error:", err);
    await ctx.answerPreCheckoutQuery(false, {
      error_message: "Ошибка проверки платежа. Попробуйте ещё раз.",
    });
  }
}

export async function handleSuccessfulPayment(ctx: Context): Promise<void> {
  const payment = ctx.message?.successful_payment;
  if (!payment) return;

  if (!payment.invoice_payload.startsWith(PAYCOM_PAYLOAD_PREFIX)) {
    return;
  }

  const bookingId = payment.invoice_payload.slice(PAYCOM_PAYLOAD_PREFIX.length);
  const chatId = String(ctx.chat?.id ?? ctx.from?.id ?? "");
  const now = new Date();

  try {
    const result = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: {
          barber: { select: { name: true, grade: true } },
          service: { select: { name: true } },
          payments: {
            where: { invoicePayload: payment.invoice_payload },
            take: 1,
          },
        },
      });

      if (!booking) return null;

      const existingPayment = booking.payments[0];
      const alreadyPaid =
        existingPayment?.status === "PAID" && booking.status === "CONFIRMED";

      if (existingPayment) {
        await tx.payment.update({
          where: { id: existingPayment.id },
          data: {
            status: "PAID",
            amountUzs: booking.priceUzs,
            amountTiyin: payment.total_amount,
            telegramPaymentChargeId: payment.telegram_payment_charge_id,
            providerPaymentChargeId: payment.provider_payment_charge_id,
            paidAt: existingPayment.paidAt ?? now,
          },
        });
      } else {
        await tx.payment.create({
          data: {
            bookingId: booking.id,
            provider: "PAYCOM",
            status: "PAID",
            amountUzs: booking.priceUzs,
            amountTiyin: payment.total_amount,
            invoicePayload: payment.invoice_payload,
            telegramPaymentChargeId: payment.telegram_payment_charge_id,
            providerPaymentChargeId: payment.provider_payment_charge_id,
            paidAt: now,
          },
        });
      }

      if (booking.status !== "CONFIRMED") {
        await tx.booking.update({
          where: { id: booking.id },
          data: {
            status: "CONFIRMED",
            paymentExpiresAt: null,
          },
        });
      }

      if (chatId) {
        await tx.botSession.updateMany({
          where: { telegramChatId: chatId },
          data: {
            state: "IDLE",
            draftBookingJson: Prisma.JsonNull,
          },
        });
      }

      return { booking, alreadyPaid };
    });

    if (!result) {
      await ctx.reply(
        "Оплата получена, но бронь не найдена. Пожалуйста, свяжитесь с администратором."
      );
      return;
    }

    if (result.alreadyPaid) return;

    const { booking } = result;
    const dateStr = utcToTashkentDateStr(booking.startsAt);
    const timeStr = utcToTashkentTimeStr(booking.startsAt);

    await ctx.reply(
      [
        "<b>Оплата через Paycom прошла успешно!</b>",
        "Ваша запись подтверждена.",
        "",
        `<b>Услуга:</b> ${booking.service.name}`,
        `<b>Мастер:</b> ${booking.barber.name} (${booking.barber.grade})`,
        `<b>Дата и время:</b> ${formatDateRuLong(dateStr)}, ${timeStr} (Ташкент)`,
        `<b>Оплачено:</b> ${formatUzs(booking.priceUzs)}`,
        `<b>Адрес:</b> ${SHOP_INFO.address}`,
      ].join("\n"),
      {
        parse_mode: "HTML",
        reply_markup: buildBookingActionsKeyboard(booking.id),
      }
    );

    void notifyBookingCreated(booking.id);
  } catch (err) {
    console.error("successful_payment handling error:", err);
    await ctx.reply(
      "Оплата прошла, но возникла задержка при обновлении записи. Администратор проверит платёж."
    );
  }
}

export function registerPaymentHandlers(bot: Bot): void {
  bot.on("pre_checkout_query", handlePreCheckoutQuery);
  bot.on("message:successful_payment", handleSuccessfulPayment);
}
