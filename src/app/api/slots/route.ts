import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isValidDateStr } from "@/lib/time";
import { getAvailableSlotsForDate } from "@/lib/booking/slots";
import {
  resolveBarberRecord,
  resolveServiceRecord,
} from "@/lib/booking/service";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  barberId: z.string().min(1, "barberId обязателен"),
  serviceId: z.string().min(1, "serviceId обязателен"),
  date: z.string().refine(isValidDateStr, "Некорректный формат даты (YYYY-MM-DD)"),
});

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const parsed = querySchema.safeParse({
      barberId: sp.get("barberId") ?? "",
      serviceId: sp.get("serviceId") ?? "",
      date: sp.get("date") ?? "",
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

    const [barber, service] = await Promise.all([
      resolveBarberRecord(parsed.data.barberId),
      resolveServiceRecord(parsed.data.serviceId),
    ]);

    if (!barber) {
      return NextResponse.json({ error: "Мастер не найден" }, { status: 404 });
    }
    if (!service) {
      return NextResponse.json({ error: "Услуга не найдена" }, { status: 404 });
    }

    const result = await getAvailableSlotsForDate({
      barberId: barber.id,
      serviceId: service.id,
      dateStr: parsed.data.date,
    });

    return NextResponse.json(result);
  } catch (err) {
    console.error("GET /api/slots error:", err);
    return NextResponse.json(
      { error: "Не удалось рассчитать свободные слоты" },
      { status: 500 }
    );
  }
}
