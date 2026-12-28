import { NextRequest, NextResponse } from "next/server";
import type { Update } from "grammy/types";
import { handleTelegramUpdate } from "@/lib/telegram/bot";
import {
  isTelegramBotConfigured,
  verifyWebhookSecret,
} from "@/lib/telegram/init-data";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const secretHeader = request.headers.get("x-telegram-bot-api-secret-token");
  if (!verifyWebhookSecret(secretHeader)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isTelegramBotConfigured()) {
    return NextResponse.json(
      { ok: false, error: "TELEGRAM_BOT_TOKEN не настроен" },
      { status: 503 }
    );
  }

  try {
    const update = (await request.json()) as Update;
    await handleTelegramUpdate(update);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("POST /api/telegram/webhook error:", err);
    return NextResponse.json(
      { error: "Webhook processing error" },
      { status: 500 }
    );
  }
}
