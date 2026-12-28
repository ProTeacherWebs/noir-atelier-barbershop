import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { handleAuthError, requireAdmin } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/password";

export const dynamic = "force-dynamic";

const createBarberSchema = z.object({
  name: z.string().trim().min(2, "Укажите имя мастера"),
  slug: z
    .string()
    .trim()
    .min(2)
    .regex(/^[a-z0-9-]+$/, "Slug: только латиница, цифры и дефис"),
  grade: z.string().trim().min(2).default("Barber"),
  experienceYears: z.coerce.number().int().min(0).max(60).default(1),
  bio: z.string().trim().default(""),
  approach: z.string().trim().default(""),
  specialties: z.array(z.string().trim().min(1)).default([]),
  avatarUrl: z.string().trim().min(1).default("/images/barber-timur.jpg"),
  telegramChatId: z.string().trim().optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
  email: z.string().trim().email().optional().or(z.literal("")),
  password: z.string().min(6).optional().or(z.literal("")),
});

export async function GET() {
  try {
    await requireAdmin();

    const barbers = await prisma.barber.findMany({
      include: {
        user: { select: { id: true, email: true, isActive: true } },
        portfolio: { orderBy: { sortOrder: "asc" } },
        barberServices: { select: { serviceId: true, customPriceUzs: true, customDurationMin: true } },
        _count: { select: { bookings: true, reviews: true } },
      },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });

    return NextResponse.json({ barbers });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("GET /api/admin/barbers error:", err);
    return NextResponse.json({ error: "Ошибка загрузки мастеров" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireAdmin();

    const raw: unknown = await request.json().catch(() => null);
    const parsed = createBarberSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Некорректные данные" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const email = d.email ? d.email.toLowerCase() : null;
    if (email && !d.password) {
      return NextResponse.json(
        { error: "Укажите пароль для создания аккаунта мастера" },
        { status: 400 }
      );
    }

    const created = await prisma.$transaction(async (tx) => {
      let userId: string | null = null;
      if (email && d.password) {
        const passwordHash = await hashPassword(d.password);
        const user = await tx.user.create({
          data: {
            email,
            passwordHash,
            role: "BARBER",
            name: d.name,
            isActive: d.isActive,
          },
        });
        userId = user.id;
      }

      const barber = await tx.barber.create({
        data: {
          userId,
          slug: d.slug,
          name: d.name,
          grade: d.grade,
          experienceYears: d.experienceYears,
          bio: d.bio,
          approach: d.approach,
          specialties: d.specialties,
          avatarUrl: d.avatarUrl,
          telegramChatId: d.telegramChatId || null,
          sortOrder: d.sortOrder,
          isActive: d.isActive,
        },
        include: {
          user: { select: { id: true, email: true, isActive: true } },
          portfolio: true,
          barberServices: true,
        },
      });

      // Базовый 7-дневный график (пн — выходной)
      await tx.workingHours.createMany({
        data: Array.from({ length: 7 }).map((_, dayOfWeek) => ({
          barberId: barber.id,
          dayOfWeek,
          isWorking: dayOfWeek !== 1,
          startTime: "10:00",
          endTime: "22:00",
          breakStart: dayOfWeek !== 1 ? "14:00" : null,
          breakEnd: dayOfWeek !== 1 ? "15:00" : null,
        })),
      });

      return barber;
    });

    return NextResponse.json({ barber: created }, { status: 201 });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("Unique constraint")) {
      return NextResponse.json(
        { error: "Барбер с таким slug или email уже существует" },
        { status: 409 }
      );
    }
    console.error("POST /api/admin/barbers error:", err);
    return NextResponse.json({ error: "Не удалось создать мастера" }, { status: 500 });
  }
}
