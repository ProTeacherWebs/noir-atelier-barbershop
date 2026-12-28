import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { validateTelegramInitData } from "@/lib/telegram/init-data";

export const dynamic = "force-dynamic";

const authSchema = z.object({
  initData: z.string().min(1, "initData обязателен"),
});

export async function POST(request: NextRequest) {
  try {
    const raw: unknown = await request.json().catch(() => null);
    const parsed = authSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Некорректный запрос" },
        { status: 400 }
      );
    }

    const validation = validateTelegramInitData(parsed.data.initData);
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 401 });
    }

    const { user } = validation;
    const existing =
      (await prisma.client.findUnique({ where: { telegramId: user.id } })) ??
      (await prisma.client.findUnique({ where: { telegramChatId: user.id } }));

    const client = existing
      ? await prisma.client.update({
          where: { id: existing.id },
          data: {
            telegramId: user.id,
            telegramChatId: user.id,
            telegramUsername: user.username ?? existing.telegramUsername,
          },
          select: {
            id: true,
            name: true,
            phone: true,
            telegramUsername: true,
          },
        })
      : await prisma.client.create({
          data: {
            name: user.fullName,
            telegramId: user.id,
            telegramChatId: user.id,
            telegramUsername: user.username ?? null,
          },
          select: {
            id: true,
            name: true,
            phone: true,
            telegramUsername: true,
          },
        });

    return NextResponse.json({ user, client });
  } catch (err) {
    console.error("POST /api/tg/auth error:", err);
    return NextResponse.json(
      { error: "Не удалось выполнить авторизацию Telegram" },
      { status: 500 }
    );
  }
}
