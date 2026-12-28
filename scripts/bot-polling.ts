import path from "path";

const envPath = path.resolve(process.cwd(), ".env");
try {
  if (typeof process.loadEnvFile === "function") {
    process.loadEnvFile(envPath);
  }
} catch {
  // .env может отсутствовать, если переменные уже заданы в окружении
}

async function main() {
  const [
    { Bot },
    { getTelegramBotToken },
    { registerAllBotHandlers, syncBotCommands },
  ] = await Promise.all([
    import("grammy"),
    import("../src/lib/telegram/init-data"),
    import("../src/lib/telegram/bot"),
  ]);

  const token = getTelegramBotToken();
  if (!token) {
    console.error("TELEGRAM_BOT_TOKEN не задан или содержит заглушку в .env");
    process.exitCode = 1;
    return;
  }

  const bot = new Bot(token);
  registerAllBotHandlers(bot);

  await bot.api.deleteWebhook({ drop_pending_updates: false });
  await syncBotCommands(bot);
  const me = await bot.api.getMe();
  console.log(`Telegram bot @${me.username} started in local long-polling mode.`);

  await bot.start();
}

main().catch((err) => {
  console.error("Bot polling error:", err);
  process.exitCode = 1;
});
