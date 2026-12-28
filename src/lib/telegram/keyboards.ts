import { InlineKeyboard } from "grammy";

export function buildMainMenuInlineKeyboard(appUrl: string): InlineKeyboard {
  const kb = new InlineKeyboard();
  const normalized = appUrl.trim().replace(/\/+$/, "");

  kb.text("✂️ Записаться", "menu:book")
    .text("🤖 ИИ-ассистент", "menu:ai")
    .row();

  if (normalized.startsWith("https://")) {
    kb.webApp("📱 Открыть Mini App", `${normalized}/tg`).row();
  }

  return kb
    .text("💈 Мастера", "menu:barbers")
    .text("📋 Услуги и цены", "menu:services")
    .row()
    .text("📅 Мои записи", "menu:bookings")
    .text("📍 Контакты", "menu:contacts");
}

export function buildBackToMenuKeyboard(): InlineKeyboard {
  return new InlineKeyboard().text("🏠 Главное меню", "menu:home");
}

export function buildAiWelcomeInlineKeyboard(): InlineKeyboard {
  return new InlineKeyboard()
    .text("⚡ Ближайшее окно сегодня", "ai_quick:today")
    .row()
    .text("✂️ Стрижка завтра днём", "ai_quick:tomorrow")
    .row()
    .text("📋 Услуги и мастера", "ai_quick:services")
    .row()
    .text("🏠 Главное меню", "menu:home");
}

export function buildContactsInlineKeyboard(appUrl: string): InlineKeyboard {
  const kb = new InlineKeyboard();
  const normalized = appUrl.trim().replace(/\/+$/, "");

  kb.text("📍 Показать на карте", "menu:location").row();

  if (normalized.startsWith("https://")) {
    kb.url("🌐 Открыть сайт", normalized).row();
  }

  return kb
    .text("✂️ Записаться", "menu:book")
    .text("🏠 Меню", "menu:home");
}

export function buildBookingActionsKeyboard(
  bookingId: string,
  isPending = false
): InlineKeyboard {
  const kb = new InlineKeyboard();
  if (isPending) {
    kb.text("💳 Оплатить через Paycom", `ai_pay:${bookingId}`).row();
  }
  return kb
    .text("🔄 Перенести", `bk_resched:${bookingId}`)
    .text("❌ Отменить", `bk_cancel:${bookingId}`)
    .row()
    .text("🏠 Главное меню", "menu:home");
}

export function buildReminder24hKeyboard(bookingId: string): InlineKeyboard {
  return new InlineKeyboard()
    .text("✅ Подтвердить", `bk_confirm:${bookingId}`)
    .row()
    .text("🔄 Перенести", `bk_resched:${bookingId}`)
    .text("❌ Отменить", `bk_cancel:${bookingId}`);
}

export function buildReviewRatingKeyboard(bookingId: string): InlineKeyboard {
  return new InlineKeyboard()
    .text("1 ⭐", `rev_rate:${bookingId}:1`)
    .text("2 ⭐", `rev_rate:${bookingId}:2`)
    .text("3 ⭐", `rev_rate:${bookingId}:3`)
    .text("4 ⭐", `rev_rate:${bookingId}:4`)
    .text("5 ⭐", `rev_rate:${bookingId}:5`);
}

export function buildReviewSkipKeyboard(bookingId: string): InlineKeyboard {
  return new InlineKeyboard().text(
    "Пропустить комментарий",
    `rev_skip:${bookingId}`
  );
}
