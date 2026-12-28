import { Prisma } from "@prisma/client";
import { InlineKeyboard } from "grammy";
import prisma from "@/lib/db";
import type { BookingAlternatives } from "@/lib/booking/alternatives";
import { expireUnpaidBookings } from "@/lib/booking/service";
import { SHOP_INFO } from "@/lib/mock-data";
import {
  addDaysToDateStr,
  formatDateRuLong,
  formatDateRuShort,
  getTashkentTodayStr,
  utcToTashkentTimeStr,
} from "@/lib/time";
import {
  createAiChatCompletion,
  isAiConfigured,
  type AiChatMessage,
} from "./client";
import {
  AI_TOOLS,
  executeAiTool,
  type AiToolContext,
  type DraftAltBarber,
  type DraftBookingData,
} from "./tools";

export type { DraftAltBarber, DraftBookingData };

interface StoredChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface BarberAiAgentResult {
  text: string;
  replyMarkup?: InlineKeyboard;
}

const MAX_HISTORY_MESSAGES = 10;
const MAX_TOOL_ITERATIONS = 5;

export function readDraftBooking(
  raw: Prisma.JsonValue | null | undefined
): DraftBookingData {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }
  const obj = raw as Record<string, unknown>;
  const draft: DraftBookingData = {};

  if (typeof obj.barberId === "string") draft.barberId = obj.barberId;
  if (typeof obj.serviceId === "string") draft.serviceId = obj.serviceId;
  if (typeof obj.date === "string") draft.date = obj.date;
  if (typeof obj.time === "string") draft.time = obj.time;
  if (typeof obj.pendingBookingId === "string") {
    draft.pendingBookingId = obj.pendingBookingId;
  }

  if (Array.isArray(obj.altBarbers)) {
    const parsedAlts: DraftAltBarber[] = [];
    for (const item of obj.altBarbers) {
      if (item && typeof item === "object" && !Array.isArray(item)) {
        const alt = item as Record<string, unknown>;
        if (
          typeof alt.barberId === "string" &&
          typeof alt.barberName === "string" &&
          typeof alt.time === "string" &&
          typeof alt.priceUzs === "number"
        ) {
          parsedAlts.push({
            barberId: alt.barberId,
            barberName: alt.barberName,
            time: alt.time,
            priceUzs: alt.priceUzs,
          });
        }
      }
    }
    if (parsedAlts.length > 0) {
      draft.altBarbers = parsedAlts;
    }
  }

  return draft;
}

function readChatHistory(
  raw: Prisma.JsonValue | null | undefined
): StoredChatMessage[] {
  if (!Array.isArray(raw)) return [];
  const result: StoredChatMessage[] = [];
  for (const item of raw) {
    if (item && typeof item === "object" && !Array.isArray(item)) {
      const obj = item as Record<string, unknown>;
      if (
        (obj.role === "user" || obj.role === "assistant") &&
        typeof obj.content === "string" &&
        obj.content.trim().length > 0
      ) {
        result.push({ role: obj.role, content: obj.content });
      }
    }
  }
  return result.slice(-MAX_HISTORY_MESSAGES);
}

export function buildAiAlternativesKeyboard(
  alternatives: BookingAlternatives,
  draft: DraftBookingData
): InlineKeyboard | undefined {
  const kb = new InlineKeyboard();
  let hasButtons = false;

  if (draft.date && alternatives.otherTimesSameDay.length > 0) {
    const times = alternatives.otherTimesSameDay.slice(0, 4);
    times.forEach((time, idx) => {
      kb.text(time, `ai_slot:${draft.date}:${time}`);
      if (idx % 2 === 1 && idx < times.length - 1) kb.row();
    });
    kb.row();
    hasButtons = true;
  }

  if (alternatives.otherDaysSameBarber.length > 0) {
    const days = alternatives.otherDaysSameBarber.slice(0, 3);
    days.forEach((day) => {
      kb.text(
        `📅 ${formatDateRuShort(day.date)} (${day.firstTime})`,
        `ai_day:${day.date}`
      );
    });
    kb.row();
    hasButtons = true;
  }

  const altBarbers =
    draft.altBarbers ??
    alternatives.otherBarbersSameTime.slice(0, 3).map((b) => ({
      barberId: b.barberId,
      barberName: b.barberName,
      time: b.time,
      priceUzs: b.priceUzs,
    }));

  if (altBarbers.length > 0) {
    altBarbers.slice(0, 3).forEach((b, idx) => {
      const shortName = b.barberName.split(" ")[0] || b.barberName;
      kb.text(`💈 ${shortName} · ${b.time}`, `ai_barber:${idx}`).row();
    });
    hasButtons = true;
  }

  if (!hasButtons) {
    return undefined;
  }

  kb.text("❌ Отменить подбор", "ai_cancel_draft");
  return kb;
}

export function buildPendingPaymentKeyboard(bookingId: string): InlineKeyboard {
  return new InlineKeyboard()
    .text("💳 Оплатить через Paycom", `ai_pay:${bookingId}`)
    .row()
    .text("❌ Отменить бронь", "ai_cancel_draft");
}

function buildSystemPrompt(clientName: string): string {
  const now = new Date();
  const todayStr = getTashkentTodayStr(now);
  const tomorrowStr = addDaysToDateStr(todayStr, 1);
  const currentTime = utcToTashkentTimeStr(now);

  return [
    `Ты — вежливый и лаконичный ИИ-администратор барбершопа ${SHOP_INFO.name} в Ташкенте.`,
    `Адрес: ${SHOP_INFO.city}, ${SHOP_INFO.address}. Режим работы: ${SHOP_INFO.workingHours}. Валюта: UZS (сумы).`,
    `Текущая дата и время (Asia/Tashkent, UTC+5): ${todayStr} (${formatDateRuLong(todayStr)}), ${currentTime}.`,
    `Завтра: ${tomorrowStr} (${formatDateRuLong(tomorrowStr)}).`,
    `Имя клиента в Telegram: ${clientName}.`,
    "",
    "Правила работы:",
    "1. Всегда отвечай по-русски, кратко, уважительно и без markdown-таблиц.",
    "2. Никогда не выдумывай услуги, мастеров, цены или свободные слоты. Сначала вызывай get_services и get_barbers, чтобы получить реальные данные и ID.",
    "3. Перед тем как обещать время, обязательно проверь его через check_availability.",
    "4. Если выбранное время занято или у мастера выходной, отпуск, больничный или перерыв — вежливо объясни причину и вызови find_alternatives (или используй возвращённые альтернативы). Пользователю автоматически отобразятся inline-кнопки с вариантами.",
    "5. Вызывай create_pending_booking_for_payment ТОЛЬКО когда клиент явно подтвердил конкретную услугу, мастера, дату и время.",
    "6. После создания предварительной брони сообщи, что слот удерживается 15 минут до оплаты через Paycom, и предложи нажать кнопку оплаты ниже. Никогда не утверждай, что оплата уже прошла.",
  ].join("\n");
}

export async function runBarberAiAgent(params: {
  telegramId: string;
  telegramChatId: string;
  telegramUsername?: string;
  clientName: string;
  userText: string;
}): Promise<BarberAiAgentResult> {
  await expireUnpaidBookings();

  if (!isAiConfigured()) {
    return {
      text: [
        "ИИ-ассистент пока не подключён: в файле .env не задан рабочий GROQ_API_KEY (Groq GPT) или GEMINI_API_KEY (Gemini 3.5/3.8 Flash-Lite).",
        "",
        "Вы можете записаться прямо сейчас через кнопку «✂️ Записаться» в меню или на сайте.",
      ].join("\n"),
    };
  }

  const session = await prisma.botSession.findUnique({
    where: { telegramChatId: params.telegramChatId },
  });

  const history = readChatHistory(session?.messagesJson);
  const previousDraft = readDraftBooking(session?.draftBookingJson);

  const messages: AiChatMessage[] = [
    { role: "system", content: buildSystemPrompt(params.clientName) },
    ...history,
    { role: "user", content: params.userText },
  ];

  const toolCtx: AiToolContext = {
    telegramId: params.telegramId,
    telegramChatId: params.telegramChatId,
    telegramUsername: params.telegramUsername,
    clientName: params.clientName,
    capturedDraft: previousDraft,
  };

  let finalText = "";

  try {
    for (let step = 0; step < MAX_TOOL_ITERATIONS; step += 1) {
      const completion = await createAiChatCompletion({
        messages,
        tools: AI_TOOLS,
        temperature: 0.2,
      });

      const assistantMsg = completion.message;

      if (assistantMsg.tool_calls && assistantMsg.tool_calls.length > 0) {
        messages.push({
          role: "assistant",
          content: assistantMsg.content,
          tool_calls: assistantMsg.tool_calls,
        });

        for (const call of assistantMsg.tool_calls) {
          const toolOutput = await executeAiTool(
            call.function.name,
            call.function.arguments,
            toolCtx
          );
          messages.push({
            role: "tool",
            tool_call_id: call.id,
            name: call.function.name,
            content: toolOutput,
          });
        }
        continue;
      }

      finalText = (assistantMsg.content ?? "").trim();
      break;
    }
  } catch (err) {
    console.error("Barber AI agent error:", err);
    return {
      text: "Извините, ИИ-ассистент временно недоступен. Попробуйте повторить сообщение через минуту или воспользуйтесь кнопкой «✂️ Записаться».",
    };
  }

  if (!finalText) {
    finalText = toolCtx.createdPendingBooking
      ? `Предварительная бронь создана на ${formatDateRuShort(toolCtx.createdPendingBooking.date)}, ${toolCtx.createdPendingBooking.time}. Слот удерживается 15 минут — нажмите кнопку ниже для оплаты через Paycom.`
      : toolCtx.capturedAlternatives
        ? "Выбранное время недоступно. Пожалуйста, выберите один из свободных вариантов ниже:"
        : "Уточните, пожалуйста, какую услугу, мастера и дату вы хотите выбрать.";
  }

  const nextDraft: DraftBookingData = {
    ...previousDraft,
    ...(toolCtx.capturedDraft ?? {}),
  };

  const nextHistory: StoredChatMessage[] = [
    ...history,
    { role: "user" as const, content: params.userText },
    { role: "assistant" as const, content: finalText },
  ].slice(-MAX_HISTORY_MESSAGES);

  const nextState = toolCtx.createdPendingBooking
    ? "AWAITING_PAYMENT"
    : "AI_CHAT";

  await prisma.botSession.upsert({
    where: { telegramChatId: params.telegramChatId },
    update: {
      state: nextState,
      messagesJson: nextHistory as unknown as Prisma.InputJsonValue,
      draftBookingJson: nextDraft as unknown as Prisma.InputJsonValue,
    },
    create: {
      telegramChatId: params.telegramChatId,
      state: nextState,
      messagesJson: nextHistory as unknown as Prisma.InputJsonValue,
      draftBookingJson: nextDraft as unknown as Prisma.InputJsonValue,
    },
  });

  let replyMarkup: InlineKeyboard | undefined;
  if (toolCtx.createdPendingBooking) {
    replyMarkup = buildPendingPaymentKeyboard(toolCtx.createdPendingBooking.id);
  } else if (toolCtx.capturedAlternatives) {
    replyMarkup = buildAiAlternativesKeyboard(
      toolCtx.capturedAlternatives,
      nextDraft
    );
  }

  return {
    text: finalText,
    ...(replyMarkup ? { replyMarkup } : {}),
  };
}
