import type { Context } from "grammy";
import prisma from "@/lib/db";
import { buildReviewSkipKeyboard } from "./keyboards";

export async function handleReviewRateCallback(
  ctx: Context,
  bookingId: string,
  rating: number
): Promise<void> {
  const chatId = String(ctx.chat?.id ?? "");
  if (!chatId || rating < 1 || rating > 5) {
    await ctx.answerCallbackQuery({ text: "Некорректная оценка" });
    return;
  }

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      client: { select: { id: true, telegramChatId: true } },
      barber: { select: { id: true, name: true } },
    },
  });

  if (!booking || booking.client.telegramChatId !== chatId) {
    await ctx.answerCallbackQuery({ text: "Запись не найдена" });
    return;
  }

  await prisma.$transaction([
    prisma.review.upsert({
      where: { bookingId: booking.id },
      update: { rating, isPublished: true },
      create: {
        bookingId: booking.id,
        barberId: booking.barberId,
        clientId: booking.clientId,
        rating,
        isPublished: true,
        source: "TELEGRAM",
      },
    }),
    prisma.botSession.upsert({
      where: { telegramChatId: chatId },
      update: {
        state: "AWAITING_REVIEW_TEXT",
        pendingReviewBookingId: booking.id,
      },
      create: {
        telegramChatId: chatId,
        state: "AWAITING_REVIEW_TEXT",
        pendingReviewBookingId: booking.id,
      },
    }),
  ]);

  await ctx.answerCallbackQuery({ text: `Оценка ${rating}/5 принята!` });
  await ctx.reply(
    `Спасибо за оценку ${rating} ⭐ для мастера ${booking.barber.name}!\nНапишите, пожалуйста, короткий комментарий к отзыву (или нажмите кнопку ниже, чтобы пропустить):`,
    { reply_markup: buildReviewSkipKeyboard(booking.id) }
  );
}

export async function handleReviewSkipCallback(
  ctx: Context,
  bookingId: string
): Promise<void> {
  const chatId = String(ctx.chat?.id ?? "");
  if (!chatId) return;

  await prisma.botSession.upsert({
    where: { telegramChatId: chatId },
    update: { state: "IDLE", pendingReviewBookingId: null },
    create: {
      telegramChatId: chatId,
      state: "IDLE",
      pendingReviewBookingId: null,
    },
  });

  await ctx.answerCallbackQuery({ text: "Сохранено без комментария" });
  await ctx.reply(
    `Благодарим за ваш отзыв! Будем рады видеть вас снова в NOIR ATELIER.`
  );
  void bookingId;
}

export async function handleReviewTextMessage(
  ctx: Context,
  text: string
): Promise<boolean> {
  const chatId = String(ctx.chat?.id ?? "");
  if (!chatId) return false;

  const session = await prisma.botSession.findUnique({
    where: { telegramChatId: chatId },
  });

  if (
    !session ||
    session.state !== "AWAITING_REVIEW_TEXT" ||
    !session.pendingReviewBookingId
  ) {
    return false;
  }

  const trimmed = text.trim();
  if (!trimmed) return true;

  await prisma.$transaction([
    prisma.review.updateMany({
      where: { bookingId: session.pendingReviewBookingId },
      data: { comment: trimmed.slice(0, 1000) },
    }),
    prisma.botSession.update({
      where: { telegramChatId: chatId },
      data: { state: "IDLE", pendingReviewBookingId: null },
    }),
  ]);

  await ctx.reply(
    "Спасибо за ваш подробный отзыв! Он уже сохранён в NOIR ATELIER. До новой встречи!"
  );
  return true;
}
