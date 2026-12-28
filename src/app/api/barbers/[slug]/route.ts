import { NextRequest, NextResponse } from "next/server";
import { getPublicBarberBySlug } from "@/lib/public-data";
import { findNextAvailableSlots } from "@/lib/booking/slots";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const data = await getPublicBarberBySlug(slug);

    if (!data) {
      return NextResponse.json({ error: "Мастер не найден" }, { status: 404 });
    }

    const upcoming = await findNextAvailableSlots({
      barberId: data.barber.id,
      serviceId: data.barberServices[0]?.id,
      daysAhead: 14,
      limit: 12,
    });

    return NextResponse.json({
      barber: data.barber,
      services: data.barberServices,
      reviews: data.reviews,
      upcomingSlots: upcoming.slots,
    });
  } catch (err) {
    console.error("GET /api/barbers/[slug] error:", err);
    return NextResponse.json(
      { error: "Не удалось загрузить профиль мастера" },
      { status: 500 }
    );
  }
}
