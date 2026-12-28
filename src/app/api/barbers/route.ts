import { NextRequest, NextResponse } from "next/server";
import { getPublicCatalogData } from "@/lib/public-data";
import { resolveServiceRecord } from "@/lib/booking/service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const serviceParam =
      request.nextUrl.searchParams.get("serviceId") ??
      request.nextUrl.searchParams.get("serviceSlug");

    const catalog = await getPublicCatalogData();

    if (!serviceParam) {
      return NextResponse.json({ barbers: catalog.barbers });
    }

    const service = await resolveServiceRecord(serviceParam);
    if (!service) {
      return NextResponse.json({ error: "Услуга не найдена" }, { status: 404 });
    }

    const filtered = catalog.barbers.filter((barber) =>
      barber.serviceIds.includes(service.id)
    );

    return NextResponse.json({ barbers: filtered });
  } catch (err) {
    console.error("GET /api/barbers error:", err);
    return NextResponse.json(
      { error: "Не удалось загрузить мастеров" },
      { status: 500 }
    );
  }
}
