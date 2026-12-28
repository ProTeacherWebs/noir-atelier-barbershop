import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { handleAuthError, requireAdmin } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/password";

export const dynamic = "force-dynamic";

const updateBarberSchema = z.object({
  name: z.string().trim().min(2).optional(),
  slug: z
    .string()
    .trim()
    .min(2)
    .regex(/^[a-z0-9-]+$/, "Slug: только латиница, цифры и дефис")
    .optional(),
  grade: z.string().trim().min(2).optional(),
  experienceYears: z.coerce.number().int().min(0).max(60).optional(),
  bio: z.string().trim().optional(),
  approach: z.string().trim().optional(),
  specialties: z.array(z.string().trim().min(1)).optional(),
  avatarUrl: z.string().trim().min(1).optional(),
  telegramChatId: z.string().trim().nullable().optional(),
  sortOrder: z.coerce.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
  email: z.string().trim().email().optional().or(z.literal("")),
  password: z.string().min(6).optional().or(z.literal("")),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await params;

    const raw: unknown = await request.json().catch(() => null);
    const parsed = updateBarberSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Некорректные данные" },
        { status: 400 }
      );
    }

    const existing = await prisma.barber.findUnique({
      where: { id },
      include: { user: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Мастер не найден" }, { status: 404 });
    }

    const d = parsed.data;
    const updated = await prisma.$transaction(async (tx) => {
      let userId = existing.userId;

      if (d.email || d.password) {
        if (existing.userId) {
          await tx.user.update({
            where: { id: existing.userId },
            data: {
              ...(d.email ? { email: d.email.toLowerCase() } : {}),
              ...(d.name ? { name: d.name } : {}),
              ...(d.isActive !== undefined ? { isActive: d.isActive } : {}),
              ...(d.password ? { passwordHash: await hashPassword(d.password) } : {}),
            },
          });
        } else if (d.email && d.password) {
          const newUser = await tx.user.create({
            data: {
              email: d.email.toLowerCase(),
              passwordHash: await hashPassword(d.password),
              role: "BARBER",
              name: d.name ?? existing.name,
              isActive: d.isActive ?? existing.isActive,
            },
          });
          userId = newUser.id;
        }
      }

      return tx.barber.update({
        where: { id },
        data: {
          userId,
          ...(d.name !== undefined ? { name: d.name } : {}),
          ...(d.slug !== undefined ? { slug: d.slug } : {}),
          ...(d.grade !== undefined ? { grade: d.grade } : {}),
          ...(d.experienceYears !== undefined
            ? { experienceYears: d.experienceYears }
            : {}),
          ...(d.bio !== undefined ? { bio: d.bio } : {}),
          ...(d.approach !== undefined ? { approach: d.approach } : {}),
          ...(d.specialties !== undefined ? { specialties: d.specialties } : {}),
          ...(d.avatarUrl !== undefined ? { avatarUrl: d.avatarUrl } : {}),
          ...(d.telegramChatId !== undefined
            ? { telegramChatId: d.telegramChatId || null }
            : {}),
          ...(d.sortOrder !== undefined ? { sortOrder: d.sortOrder } : {}),
          ...(d.isActive !== undefined ? { isActive: d.isActive } : {}),
        },
        include: {
          user: { select: { id: true, email: true, isActive: true } },
          portfolio: { orderBy: { sortOrder: "asc" } },
          barberServices: true,
        },
      });
    });

    return NextResponse.json({ barber: updated });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("Unique constraint")) {
      return NextResponse.json(
        { error: "Указанный slug или email уже занят" },
        { status: 409 }
      );
    }
    console.error("PATCH /api/admin/barbers/[id] error:", err);
    return NextResponse.json({ error: "Не удалось обновить мастера" }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await params;

    const bookingsCount = await prisma.booking.count({ where: { barberId: id } });
    if (bookingsCount > 0) {
      await prisma.barber.update({
        where: { id },
        data: { isActive: false },
      });
      return NextResponse.json({
        ok: true,
        deactivated: true,
        message: "У мастера есть история записей — профиль скрыт (деактивирован).",
      });
    }

    await prisma.barber.delete({ where: { id } });
    return NextResponse.json({ ok: true, deactivated: false });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("DELETE /api/admin/barbers/[id] error:", err);
    return NextResponse.json({ error: "Не удалось удалить мастера" }, { status: 500 });
  }
}
