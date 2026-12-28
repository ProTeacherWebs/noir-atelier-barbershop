import crypto from "crypto";

export interface ValidatedTelegramUser {
  id: string;
  firstName: string;
  lastName?: string;
  username?: string;
  fullName: string;
}

export type InitDataValidationResult =
  | { ok: true; user: ValidatedTelegramUser; authDate: number }
  | { ok: false; error: string };

const PLACEHOLDER_TOKENS = new Set([
  "",
  "123456:ABC-DEF...",
  "your-bot-token",
]);

export function getTelegramBotToken(): string | null {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim() ?? "";
  if (!token || PLACEHOLDER_TOKENS.has(token) || !token.includes(":")) {
    return null;
  }
  return token;
}

export function isTelegramBotConfigured(): boolean {
  return getTelegramBotToken() !== null;
}

function timingSafeHexOrStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyWebhookSecret(headerValue: string | null): boolean {
  const expected = process.env.TELEGRAM_WEBHOOK_SECRET?.trim() ?? "";
  if (!expected || !headerValue) return false;
  return timingSafeHexOrStringEqual(headerValue.trim(), expected);
}

export function validateTelegramInitData(
  initData: string,
  botToken: string | null = getTelegramBotToken(),
  maxAgeSec = 86_400
): InitDataValidationResult {
  if (!botToken) {
    return {
      ok: false,
      error: "TELEGRAM_BOT_TOKEN не настроен на сервере",
    };
  }

  if (!initData || !initData.trim()) {
    return { ok: false, error: "Отсутствует initData" };
  }

  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) {
    return { ok: false, error: "В initData отсутствует подпись hash" };
  }

  const pairs: string[] = [];
  params.forEach((value, key) => {
    if (key !== "hash") {
      pairs.push(`${key}=${value}`);
    }
  });
  pairs.sort();
  const dataCheckString = pairs.join("\n");

  const secretKey = crypto
    .createHmac("sha256", "WebAppData")
    .update(botToken)
    .digest();

  const calculatedHash = crypto
    .createHmac("sha256", secretKey)
    .update(dataCheckString)
    .digest("hex");

  if (!timingSafeHexOrStringEqual(calculatedHash, hash)) {
    return { ok: false, error: "Неверная подпись initData" };
  }

  const authDateRaw = Number(params.get("auth_date") ?? "0");
  if (!Number.isFinite(authDateRaw) || authDateRaw <= 0) {
    return { ok: false, error: "Некорректный auth_date в initData" };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (nowSec - authDateRaw > maxAgeSec) {
    return { ok: false, error: "Сессия Telegram устарела. Откройте Mini App заново." };
  }

  const userJson = params.get("user");
  if (!userJson) {
    return { ok: false, error: "В initData отсутствуют данные пользователя" };
  }

  try {
    const parsed = JSON.parse(userJson) as {
      id?: number | string;
      first_name?: string;
      last_name?: string;
      username?: string;
    };

    if (!parsed.id) {
      return { ok: false, error: "Некорректный Telegram user.id" };
    }

    const firstName = (parsed.first_name ?? "Гость").trim() || "Гость";
    const lastName = parsed.last_name?.trim() || undefined;
    const fullName = [firstName, lastName].filter(Boolean).join(" ");

    return {
      ok: true,
      user: {
        id: String(parsed.id),
        firstName,
        lastName,
        username: parsed.username?.trim() || undefined,
        fullName,
      },
      authDate: authDateRaw,
    };
  } catch {
    return { ok: false, error: "Не удалось разобрать данные пользователя Telegram" };
  }
}
