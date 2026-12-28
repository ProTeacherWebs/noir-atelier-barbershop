export type AiProviderName = "groq" | "gemini" | "custom";

export interface AiToolCall {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
  extra_content?: Record<string, unknown>;
}

export type AiChatMessage =
  | {
      role: "system";
      content: string;
    }
  | {
      role: "user";
      content: string;
    }
  | {
      role: "assistant";
      content: string | null;
      tool_calls?: AiToolCall[];
    }
  | {
      role: "tool";
      tool_call_id: string;
      name: string;
      content: string;
    };

export interface AiToolDefinition {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export interface AiCompletionResult {
  message: {
    role: "assistant";
    content: string | null;
    tool_calls?: AiToolCall[];
  };
  finishReason: string | null;
  provider?: AiProviderName;
  model?: string;
}

interface AiProviderTarget {
  provider: AiProviderName;
  baseUrl: string;
  apiKey: string;
  model: string;
}

interface RawChatCompletionResponse {
  choices?: Array<{
    finish_reason?: string | null;
    message?: {
      role?: string;
      content?: string | null;
      tool_calls?: AiToolCall[];
    };
  }>;
  error?: {
    message?: string;
  };
}

type OutgoingAiMessage =
  | { role: "system"; content: string }
  | { role: "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: AiToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };

const GROQ_BASE_URL = "https://api.groq.com/openai/v1";
const DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b";
const GEMINI_BASE_URL =
  "https://generativelanguage.googleapis.com/v1beta/openai";
const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_GEMINI_FALLBACK_MODELS = ["gemini-3.8-flash-lite"];
const REQUEST_TIMEOUT_MS = 25_000;

function cleanApiKey(raw: string | undefined): string | null {
  const value = raw?.trim();
  if (!value) return null;
  if (
    value.length < 10 ||
    value === "sk-..." ||
    value === "gsk_..." ||
    value === "AIza..." ||
    value.startsWith("your-") ||
    value.endsWith("...")
  ) {
    return null;
  }
  return value;
}

function stripModelPrefix(model: string): string {
  return model.trim().replace(/^models\//, "");
}

function resolveAiProviderChain(): AiProviderTarget[] {
  const groqTargets: AiProviderTarget[] = [];
  const groqKey = cleanApiKey(process.env.GROQ_API_KEY);
  if (groqKey) {
    groqTargets.push({
      provider: "groq",
      baseUrl: GROQ_BASE_URL,
      apiKey: groqKey,
      model: process.env.GROQ_MODEL?.trim() || DEFAULT_GROQ_MODEL,
    });
  }

  const geminiTargets: AiProviderTarget[] = [];
  const geminiKey = cleanApiKey(process.env.GEMINI_API_KEY);
  if (geminiKey) {
    const primaryModel = stripModelPrefix(
      process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL
    );
    const fallbackRaw = process.env.GEMINI_FALLBACK_MODELS?.trim();
    const fallbackModels = fallbackRaw
      ? fallbackRaw
          .split(",")
          .map((item) => stripModelPrefix(item))
          .filter((item) => item.length > 0)
      : DEFAULT_GEMINI_FALLBACK_MODELS;

    const uniqueModels = Array.from(
      new Set([primaryModel, ...fallbackModels].filter(Boolean))
    );

    for (const model of uniqueModels) {
      geminiTargets.push({
        provider: "gemini",
        baseUrl: GEMINI_BASE_URL,
        apiKey: geminiKey,
        model,
      });
    }
  }

  const customTargets: AiProviderTarget[] = [];
  const customKey = cleanApiKey(process.env.AI_API_KEY);
  if (customKey) {
    customTargets.push({
      provider: "custom",
      baseUrl: (
        process.env.AI_BASE_URL?.trim() || "https://api.openai.com/v1"
      ).replace(/\/+$/, ""),
      apiKey: customKey,
      model: process.env.AI_MODEL?.trim() || "gpt-4o-mini",
    });
  }

  const mode = process.env.AI_PROVIDER?.trim().toLowerCase() || "auto";
  if (mode === "gemini") {
    return [...geminiTargets, ...groqTargets, ...customTargets];
  }
  if (mode === "custom") {
    return [...customTargets, ...groqTargets, ...geminiTargets];
  }
  return [...groqTargets, ...geminiTargets, ...customTargets];
}

export function isAiConfigured(): boolean {
  return resolveAiProviderChain().length > 0;
}

export function getAiConfig(): {
  provider: AiProviderName;
  baseUrl: string;
  model: string;
} {
  const first = resolveAiProviderChain()[0];
  if (first) {
    return {
      provider: first.provider,
      baseUrl: first.baseUrl,
      model: first.model,
    };
  }
  return {
    provider: "groq",
    baseUrl: GROQ_BASE_URL,
    model: DEFAULT_GROQ_MODEL,
  };
}

function sanitizeSchemaForGemini(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeSchemaForGemini(item));
  }
  if (value && typeof value === "object") {
    const cleaned: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (key === "additionalProperties" || key === "$defs" || key === "$ref") {
        continue;
      }
      cleaned[key] = sanitizeSchemaForGemini(val);
    }
    return cleaned;
  }
  return value;
}

function prepareToolsForProvider(
  tools: AiToolDefinition[] | undefined,
  provider: AiProviderName
): AiToolDefinition[] | undefined {
  if (!tools || tools.length === 0) return undefined;
  if (provider !== "gemini") return tools;

  return tools.map((tool) => ({
    type: "function",
    function: {
      name: tool.function.name,
      description: tool.function.description,
      parameters: sanitizeSchemaForGemini(tool.function.parameters) as Record<
        string,
        unknown
      >,
    },
  }));
}

function prepareMessagesForProvider(
  messages: AiChatMessage[],
  provider: AiProviderName
): OutgoingAiMessage[] {
  return messages.map((msg): OutgoingAiMessage => {
    if (msg.role === "tool") {
      return {
        role: "tool",
        tool_call_id: msg.tool_call_id,
        content: msg.content,
      };
    }
    if (msg.role === "assistant") {
      const formattedToolCalls =
        msg.tool_calls && msg.tool_calls.length > 0
          ? provider === "gemini"
            ? msg.tool_calls
            : msg.tool_calls.map((tc) => ({
                id: tc.id,
                type: tc.type,
                function: tc.function,
              }))
          : undefined;
      return {
        role: "assistant",
        content: msg.content,
        ...(formattedToolCalls ? { tool_calls: formattedToolCalls } : {}),
      };
    }
    return {
      role: msg.role,
      content: msg.content,
    };
  });
}

async function requestCompletion(
  target: AiProviderTarget,
  params: {
    messages: AiChatMessage[];
    tools?: AiToolDefinition[];
    temperature?: number;
  }
): Promise<AiCompletionResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const outgoingTools = prepareToolsForProvider(params.tools, target.provider);
    const outgoingMessages = prepareMessagesForProvider(
      params.messages,
      target.provider
    );

    const payload: Record<string, unknown> = {
      model: target.model,
      messages: outgoingMessages,
      temperature: params.temperature ?? 0.2,
      ...(outgoingTools ? { tools: outgoingTools, tool_choice: "auto" } : {}),
      ...(target.provider === "groq" &&
      target.model.startsWith("openai/gpt-oss")
        ? { reasoning_effort: "low" }
        : {}),
    };

    const response = await fetch(`${target.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${target.apiKey}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const data = (await response
      .json()
      .catch(() => null)) as RawChatCompletionResponse | null;

    if (!response.ok) {
      const apiErr = data?.error?.message || `HTTP ${response.status}`;
      throw new Error(
        `Ошибка AI API (${target.provider}/${target.model}): ${apiErr}`
      );
    }

    const choice = data?.choices?.[0];
    const msg = choice?.message;
    if (!msg) {
      throw new Error(
        `Пустой ответ от AI API (${target.provider}/${target.model})`
      );
    }

    return {
      message: {
        role: "assistant",
        content: typeof msg.content === "string" ? msg.content : null,
        ...(Array.isArray(msg.tool_calls) && msg.tool_calls.length > 0
          ? { tool_calls: msg.tool_calls }
          : {}),
      },
      finishReason: choice?.finish_reason ?? null,
      provider: target.provider,
      model: target.model,
    };
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error(
        `Превышено время ожидания ответа от ${target.provider}/${target.model}`
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function createAiChatCompletion(params: {
  messages: AiChatMessage[];
  tools?: AiToolDefinition[];
  temperature?: number;
}): Promise<AiCompletionResult> {
  const chain = resolveAiProviderChain();
  if (chain.length === 0) {
    throw new Error(
      "Не настроен ни один AI-ключ: задайте GROQ_API_KEY или GEMINI_API_KEY в .env"
    );
  }

  let lastError: unknown;
  for (const target of chain) {
    try {
      return await requestCompletion(target, params);
    } catch (err) {
      lastError = err;
      console.warn(
        `AI provider failed, trying next if available: ${target.provider}/${target.model}`,
        err instanceof Error ? err.message : err
      );
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Все AI-провайдеры временно недоступны");
}
