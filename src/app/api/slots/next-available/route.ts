import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { findNextAvailableSlots } from "@/lib/booking/slots";
import {
  resolveBarberRecord,
  resolveServiceRecord,
} from "@/lib/booking/service";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  barberId: z.string().min(1, "barberId обязателен"),
  serviceId: z.string().optional(),
  days: z.coerce.number().int().min(1).max(30).default(14),
  limit: z.coerce.number().int().min(1).max(30).default(10),
});

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const parsed = querySchema.safeParse({
      barberId: sp.get("barberId") ?? "",
      serviceId: sp.get("serviceId") ?? undefined,
      days: sp.get("days") ?? undefined,
      limit: sp.get("limit") ?? undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Некорректные параметры запроса",
          code: "VALIDATION_ERROR",
        },
        { status: 400 }
      );
    }

    const barber = await resolveBarberRecord(parsed.data.barberId);
    if (!barber) {
      return NextResponse.json({ error: "Мастер не найден" }, { status: 404 });
    }

    let resolvedServiceId: string | undefined;
    if (parsed.data.serviceId) {
      const service = await resolveServiceRecord(parsed.data.serviceId);
      if (!service) {
        return NextResponse.json(
          { error: "Услуга не найдена" },
          { status: 404 }
        );
      }
      resolvedServiceId = service.id;
    }

    const result = await findNextAvailableSlots({
      barberId: barber.id,
      serviceId: resolvedServiceId,
      daysAhead: parsed.data.days,
      limit: parsed.data.limit,
    });

    return NextResponse.json(result);
  } catch (err) {
    console.error("GET /api/slots/next-available error:", err);
    return NextResponse.json(
      { error: "Не удалось найти ближайшие свободные слоты" },
      { status: 500 }
    );
  }
}
