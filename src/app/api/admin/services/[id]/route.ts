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

const updateServiceSchema = z.object({
  categoryId: z.string().min(1).optional(),
  name: z.string().trim().min(2).optional(),
  slug: z
    .string()
    .trim()
    .min(2)
    .regex(/^[a-z0-9-]+$/)
    .optional(),
  description: z.string().trim().optional(),
  includes: z.array(z.string().trim().min(1)).optional(),
  durationMin: z.coerce.number().int().min(5).max(480).optional(),
  priceUzs: z.coerce.number().int().min(0).optional(),
  isPopular: z.boolean().optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.coerce.number().int().min(0).optional(),
  barberAssignments: z.array(assignmentSchema).optional(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await params;
    const raw: unknown = await request.json().catch(() => null);
    const parsed = updateServiceSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Некорректные данные" },
        { status: 400 }
      );
    }

    const { barberAssignments, ...serviceData } = parsed.data;
    const service = await prisma.$transaction(async (tx) => {
      if (Object.keys(serviceData).length > 0) {
        await tx.service.update({
          where: { id },
          data: serviceData,
        });
      }

      if (barberAssignments !== undefined) {
        await tx.barberService.deleteMany({ where: { serviceId: id } });
        if (barberAssignments.length > 0) {
          await tx.barberService.createMany({
            data: barberAssignments.map((a) => ({
              barberId: a.barberId,
              serviceId: id,
              customPriceUzs: a.customPriceUzs ?? null,
              customDurationMin: a.customDurationMin ?? null,
            })),
          });
        }
      }

      return tx.service.findUnique({
        where: { id },
        include: {
          category: { select: { id: true, name: true, slug: true } },
          barberServices: true,
        },
      });
    });

    return NextResponse.json({ service });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("PATCH /api/admin/services/[id] error:", err);
    return NextResponse.json({ error: "Не удалось обновить услугу" }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await params;

    const bookingsCount = await prisma.booking.count({ where: { serviceId: id } });
    if (bookingsCount > 0) {
      await prisma.service.update({
        where: { id },
        data: { isActive: false },
      });
      return NextResponse.json({
        ok: true,
        deactivated: true,
        message: "По услуге есть записи — она скрыта из каталога.",
      });
    }

    await prisma.service.delete({ where: { id } });
    return NextResponse.json({ ok: true, deactivated: false });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("DELETE /api/admin/services/[id] error:", err);
    return NextResponse.json({ error: "Не удалось удалить услугу" }, { status: 500 });
  }
}
