import type { NotificationStatus, NotificationType } from "@prisma/client";
import type { InlineKeyboard } from "grammy";
import prisma from "@/lib/db";
import { formatUzs } from "@/lib/format";
import { SHOP_INFO } from "@/lib/mock-data";
import {
  formatDateRuLong,
  utcToTashkentDateStr,
  utcToTashkentTimeStr,
} from "@/lib/time";
import { getTelegramBotToken, isTelegramBotConfigured } from "./init-data";
import {
  buildBookingActionsKeyboard,
  buildReminder24hKeyboard,
  buildReviewRatingKeyboard,
} from "./keyboards";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export async function sendTelegramMessage(params: {
  chatId: string;
  text: string;
  replyMarkup?: InlineKeyboard;
}): Promise<{ ok: boolean; error?: string }> {
  const token = getTelegramBotToken();
  if (!token) {
    return { ok: false, error: "NOT_CONFIGURED" };
  }

  try {
    const response = await fetch(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: params.chatId,
          text: params.text,
          parse_mode: "HTML",
          ...(params.replyMarkup ? { reply_markup: params.replyMarkup } : {}),
        }),
      }
    );

    if (!response.ok) {
      const errBody = await response.text().catch(() => "");
      return {
        ok: false,
        error: `TG HTTP ${response.status}: ${errBody.slice(0, 200)}`,
      };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error",
    };
  }
}

export async function recordNotificationLog(params: {
  bookingId: string;
  type: NotificationType;
  recipientChatId: string;
  status: NotificationStatus;
  errorMessage?: string | null;
}) {
  try {
    await prisma.notificationLog.upsert({
      where: {
        bookingId_type: {
          bookingId: params.bookingId,
          type: params.type,
        },
      },
      update: {
        recipientChatId: params.recipientChatId,
        status: params.status,
        errorMessage: params.errorMessage ?? null,
        sentAt: new Date(),
      },
      create: {
        bookingId: params.bookingId,
        type: params.type,
        recipientChatId: params.recipientChatId,
        status: params.status,
        errorMessage: params.errorMessage ?? null,
      },
    });
  } catch (err) {
    console.error("Failed to record NotificationLog:", err);
  }
}

async function loadBookingForNotify(bookingId: string) {
  return prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      barber: { select: { name: true, grade: true, telegramChatId: true } },
      service: { select: { name: true } },
      client: { select: { name: true, phone: true, telegramChatId: true } },
    },
  });
}

function formatBookingSummaryHtml(bk: NonNullable<Awaited<ReturnType<typeof loadBookingForNotify>>>) {
  const dateStr = utcToTashkentDateStr(bk.startsAt);
  const timeStr = utcToTashkentTimeStr(bk.startsAt);
  return [
    `<b>Услуга:</b> ${escapeHtml(bk.service.name)}`,
    `<b>Мастер:</b> ${escapeHtml(bk.barber.name)} (${escapeHtml(bk.barber.grade)})`,
    `<b>Дата и время:</b> ${escapeHtml(formatDateRuLong(dateStr))}, ${timeStr} (Ташкент)`,
    `<b>Стоимость:</b> ${escapeHtml(formatUzs(bk.priceUzs))}`,
    `<b>Адрес:</b> ${escapeHtml(SHOP_INFO.address)}`,
  ].join("\n");
}

export async function notifyBookingCreated(bookingId: string): Promise<void> {
  if (!isTelegramBotConfigured()) return;
  const bk = await loadBookingForNotify(bookingId);
  if (!bk) return;

  if (bk.client.telegramChatId) {
    const text = `<b>Вы записаны в NOIR ATELIER</b>\n\n${formatBookingSummaryHtml(bk)}`;
    const res = await sendTelegramMessage({
      chatId: bk.client.telegramChatId,
      text,
      replyMarkup: buildBookingActionsKeyboard(bk.id),
    });
    await recordNotificationLog({
      bookingId: bk.id,
      type: "BOOKING_CREATED",
      recipientChatId: bk.client.telegramChatId,
      status: res.ok ? "SENT" : "FAILED",
      errorMessage: res.error,
    });
  }

  if (bk.barber.telegramChatId) {
    const text = `<b>Новая запись к вам</b>\nКлиент: ${escapeHtml(bk.client.name)} (${escapeHtml(bk.client.phone || "Telegram")})\n\n${formatBookingSummaryHtml(bk)}`;
    const res = await sendTelegramMessage({
      chatId: bk.barber.telegramChatId,
      text,
    });
    await recordNotificationLog({
      bookingId: bk.id,
      type: "BARBER_NEW_BOOKING",
      recipientChatId: bk.barber.telegramChatId,
      status: res.ok ? "SENT" : "FAILED",
      errorMessage: res.error,
    });
  }
}

export async function notifyBookingRescheduled(bookingId: string): Promise<void> {
  if (!isTelegramBotConfigured()) return;
  const bk = await loadBookingForNotify(bookingId);
  if (!bk) return;

  if (bk.client.telegramChatId) {
    const text = `<b>Ваша запись перенесена</b>\n\n${formatBookingSummaryHtml(bk)}`;
    const res = await sendTelegramMessage({
      chatId: bk.client.telegramChatId,
      text,
      replyMarkup: buildBookingActionsKeyboard(bk.id),
    });
    await recordNotificationLog({
      bookingId: bk.id,
      type: "BOOKING_RESCHEDULED",
      recipientChatId: bk.client.telegramChatId,
      status: res.ok ? "SENT" : "FAILED",
      errorMessage: res.error,
    });
  }

  if (bk.barber.telegramChatId) {
    const text = `<b>Перенос записи</b>\nКлиент: ${escapeHtml(bk.client.name)}\n\n${formatBookingSummaryHtml(bk)}`;
    const res = await sendTelegramMessage({
      chatId: bk.barber.telegramChatId,
      text,
    });
    await recordNotificationLog({
      bookingId: bk.id,
      type: "BARBER_BOOKING_RESCHEDULED",
      recipientChatId: bk.barber.telegramChatId,
      status: res.ok ? "SENT" : "FAILED",
      errorMessage: res.error,
    });
  }
}

export async function notifyBookingCancelled(bookingId: string): Promise<void> {
  if (!isTelegramBotConfigured()) return;
  const bk = await loadBookingForNotify(bookingId);
  if (!bk) return;

  const reasonLine = bk.cancelReason
    ? `\n<b>Причина:</b> ${escapeHtml(bk.cancelReason)}`
    : "";

  if (bk.client.telegramChatId) {
    const text = `<b>Запись отменена</b>\n\n${formatBookingSummaryHtml(bk)}${reasonLine}`;
    const res = await sendTelegramMessage({
      chatId: bk.client.telegramChatId,
      text,
    });
    await recordNotificationLog({
      bookingId: bk.id,
      type: "BOOKING_CANCELLED",
      recipientChatId: bk.client.telegramChatId,
      status: res.ok ? "SENT" : "FAILED",
      errorMessage: res.error,
    });
  }

  if (bk.barber.telegramChatId) {
    const text = `<b>Отмена записи</b>\nКлиент: ${escapeHtml(bk.client.name)}\n\n${formatBookingSummaryHtml(bk)}${reasonLine}`;
    const res = await sendTelegramMessage({
      chatId: bk.barber.telegramChatId,
      text,
    });
    await recordNotificationLog({
      bookingId: bk.id,
      type: "BARBER_BOOKING_CANCELLED",
      recipientChatId: bk.barber.telegramChatId,
      status: res.ok ? "SENT" : "FAILED",
      errorMessage: res.error,
    });
  }
}

export async function sendReminder24h(bookingId: string): Promise<boolean> {
  if (!isTelegramBotConfigured()) return false;
  const bk = await loadBookingForNotify(bookingId);
  if (!bk || !bk.client.telegramChatId) return false;

  const text = `<b>Напоминание: визит завтра</b>\n\n${formatBookingSummaryHtml(bk)}\n\nПожалуйста, подтвердите визит или выберите другое время.`;
  const res = await sendTelegramMessage({
    chatId: bk.client.telegramChatId,
    text,
    replyMarkup: buildReminder24hKeyboard(bk.id),
  });
  await recordNotificationLog({
    bookingId: bk.id,
    type: "REMINDER_24H",
    recipientChatId: bk.client.telegramChatId,
    status: res.ok ? "SENT" : "FAILED",
    errorMessage: res.error,
  });
  return res.ok;
}

export async function sendReminder1h(bookingId: string): Promise<boolean> {
  if (!isTelegramBotConfigured()) return false;
  const bk = await loadBookingForNotify(bookingId);
  if (!bk || !bk.client.telegramChatId) return false;

  const text = `<b>Ждём вас через 1 час в NOIR ATELIER</b>\n\n${formatBookingSummaryHtml(bk)}`;
  const res = await sendTelegramMessage({
    chatId: bk.client.telegramChatId,
    text,
  });
  await recordNotificationLog({
    bookingId: bk.id,
    type: "REMINDER_1H",
    recipientChatId: bk.client.telegramChatId,
    status: res.ok ? "SENT" : "FAILED",
    errorMessage: res.error,
  });
  return res.ok;
}

export async function sendReviewRequest(bookingId: string): Promise<boolean> {
  if (!isTelegramBotConfigured()) return false;
  const bk = await loadBookingForNotify(bookingId);
  if (!bk || !bk.client.telegramChatId) return false;

  const text = `<b>Как прошёл ваш визит?</b>\nМастер: ${escapeHtml(bk.barber.name)}\nУслуга: ${escapeHtml(bk.service.name)}\n\nОцените, пожалуйста, от 1 до 5 звёзд:`;
  const res = await sendTelegramMessage({
    chatId: bk.client.telegramChatId,
    text,
    replyMarkup: buildReviewRatingKeyboard(bk.id),
  });
  await recordNotificationLog({
    bookingId: bk.id,
    type: "REVIEW_REQUEST",
    recipientChatId: bk.client.telegramChatId,
    status: res.ok ? "SENT" : "FAILED",
    errorMessage: res.error,
  });
  return res.ok;
}
