import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { handleAuthError, requireAdmin } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

const assignmentSchema = z.object({
  barberId: z.string().min(1),
  customPriceUzs: z.coerce.number().int().min(0).nullable().optional(),
  customDurationMin: z.coerce.number().int().min(5).max(480).nullable().optional(),
});

const createServiceSchema = z.object({
  categoryId: z.string().min(1, "Выберите категорию"),
  name: z.string().trim().min(2, "Укажите название услуги"),
  slug: z
    .string()
    .trim()
    .min(2)
    .regex(/^[a-z0-9-]+$/, "Slug: только латиница, цифры и дефис"),
  description: z.string().trim().default(""),
  includes: z.array(z.string().trim().min(1)).default([]),
  durationMin: z.coerce.number().int().min(5).max(480),
  priceUzs: z.coerce.number().int().min(0),
  isPopular: z.boolean().default(false),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).default(0),
  barberAssignments: z.array(assignmentSchema).optional(),
});

export async function GET() {
  try {
    await requireAdmin();
    const [categories, services, barbers] = await Promise.all([
      prisma.serviceCategory.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.service.findMany({
        include: {
          category: { select: { id: true, name: true, slug: true } },
          barberServices: true,
        },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      }),
      prisma.barber.findMany({
        select: { id: true, name: true, grade: true, isActive: true },
        orderBy: { sortOrder: "asc" },
      }),
    ]);

    return NextResponse.json({ categories, services, barbers });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("GET /api/admin/services error:", err);
    return NextResponse.json({ error: "Ошибка загрузки услуг" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
    const raw: unknown = await request.json().catch(() => null);
    const parsed = createServiceSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Некорректные данные" },
        { status: 400 }
      );
    }

    const { barberAssignments, ...serviceData } = parsed.data;
    const service = await prisma.$transaction(async (tx) => {
      const created = await tx.service.create({ data: serviceData });
      if (barberAssignments && barberAssignments.length > 0) {
        await tx.barberService.createMany({
          data: barberAssignments.map((a) => ({
            barberId: a.barberId,
            serviceId: created.id,
            customPriceUzs: a.customPriceUzs ?? null,
            customDurationMin: a.customDurationMin ?? null,
          })),
        });
      }
      return tx.service.findUnique({
        where: { id: created.id },
        include: {
          category: { select: { id: true, name: true, slug: true } },
          barberServices: true,
        },
      });
    });

    return NextResponse.json({ service }, { status: 201 });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("POST /api/admin/services error:", err);
    return NextResponse.json({ error: "Не удалось создать услугу" }, { status: 500 });
  }
}
