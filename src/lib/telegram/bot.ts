import { Bot } from "grammy";
import type { Update } from "grammy/types";
import { getTelegramBotToken } from "./init-data";
import { registerBotCommands } from "./commands";
import { registerBotCallbacks } from "./callbacks";
import { registerPaymentHandlers } from "./payments";

let cachedBot: Bot | null = null;
let initPromise: Promise<Bot | null> | null = null;

export function registerAllBotHandlers(bot: Bot): void {
  registerBotCommands(bot);
  registerBotCallbacks(bot);
  registerPaymentHandlers(bot);
}

export async function syncBotCommands(bot: Bot): Promise<void> {
  try {
    await bot.api.setMyCommands([
      { command: "start", description: "Главное меню" },
      { command: "book", description: "Записаться на визит" },
      { command: "ai", description: "ИИ-ассистент записи" },
      { command: "bookings", description: "Мои записи" },
      { command: "contacts", description: "Контакты и адрес" },
    ]);
  } catch (err) {
    console.warn("Failed to sync Telegram bot commands:", err);
  }
}

export async function getTelegramBot(): Promise<Bot | null> {
  const token = getTelegramBotToken();
  if (!token) return null;

  if (cachedBot) return cachedBot;

  if (!initPromise) {
    initPromise = (async () => {
      const bot = new Bot(token);
      registerAllBotHandlers(bot);
      await bot.init();
      await syncBotCommands(bot);
      cachedBot = bot;
      return bot;
    })().catch((err) => {
      console.error("Failed to initialize Telegram bot:", err);
      initPromise = null;
      return null;
    });
  }

  return initPromise;
}

export async function handleTelegramUpdate(update: Update): Promise<boolean> {
  const bot = await getTelegramBot();
  if (!bot) return false;
  await bot.handleUpdate(update);
  return true;
}
