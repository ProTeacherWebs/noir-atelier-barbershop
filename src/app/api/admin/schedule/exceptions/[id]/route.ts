import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { handleAuthError, requireAdmin } from "@/lib/auth/guards";
import {
  dateStrToDbDate,
  dbDateToDateStr,
  isValidDateStr,
  isValidTimeStr,
} from "@/lib/time";

export const dynamic = "force-dynamic";

const updateSchema = z.object({
  dateFrom: z.string().refine(isValidDateStr).optional(),
  dateTo: z.string().refine(isValidDateStr).optional(),
  type: z
    .enum(["DAY_OFF", "VACATION", "SICK_LEAVE", "CUSTOM_HOURS", "EXTRA_BREAK"])
    .optional(),
  startTime: z.string().refine(isValidTimeStr).nullable().optional(),
  endTime: z.string().refine(isValidTimeStr).nullable().optional(),
  reason: z.string().trim().max(250).nullable().optional(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await params;
    const raw: unknown = await request.json().catch(() => null);
    const parsed = updateSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Некорректные данные" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const updated = await prisma.scheduleException.update({
      where: { id },
      data: {
        ...(d.dateFrom ? { dateFrom: dateStrToDbDate(d.dateFrom) } : {}),
        ...(d.dateTo ? { dateTo: dateStrToDbDate(d.dateTo) } : {}),
        ...(d.type ? { type: d.type } : {}),
        ...(d.startTime !== undefined ? { startTime: d.startTime || null } : {}),
        ...(d.endTime !== undefined ? { endTime: d.endTime || null } : {}),
        ...(d.reason !== undefined ? { reason: d.reason || null } : {}),
      },
    });

    return NextResponse.json({
      exception: {
        ...updated,
        dateFrom: dbDateToDateStr(updated.dateFrom),
        dateTo: dbDateToDateStr(updated.dateTo),
      },
    });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("PATCH /api/admin/schedule/exceptions/[id] error:", err);
    return NextResponse.json({ error: "Не удалось обновить исключение" }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await params;
    await prisma.scheduleException.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("DELETE /api/admin/schedule/exceptions/[id] error:", err);
    return NextResponse.json({ error: "Не удалось удалить исключение" }, { status: 500 });
  }
}
