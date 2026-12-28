import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { resolveBarberRecord } from "@/lib/booking/service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const barberParam =
      request.nextUrl.searchParams.get("barberId") ??
      request.nextUrl.searchParams.get("barberSlug");

    let barberIdFilter: string | null = null;
    if (barberParam) {
      const barber = await resolveBarberRecord(barberParam);
      if (!barber) {
        return NextResponse.json(
          { error: "Мастер не найден" },
          { status: 404 }
        );
      }
      barberIdFilter = barber.id;
    }

    const [categories, services] = await Promise.all([
      prisma.serviceCategory.findMany({
        orderBy: { sortOrder: "asc" },
      }),
      prisma.service.findMany({
        where: {
          isActive: true,
          ...(barberIdFilter
            ? {
                barberServices: {
                  some: { barberId: barberIdFilter },
                },
              }
            : {}),
        },
        include: {
          category: { select: { slug: true, name: true } },
          ...(barberIdFilter
            ? {
                barberServices: {
                  where: { barberId: barberIdFilter },
                  select: { customPriceUzs: true, customDurationMin: true },
                },
              }
            : {}),
        },
        orderBy: { sortOrder: "asc" },
      }),
    ]);

    return NextResponse.json({
      categories: categories.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        sortOrder: c.sortOrder,
      })),
      services: services.map((s) => {
        const override =
          "barberServices" in s && Array.isArray(s.barberServices)
            ? s.barberServices[0]
            : undefined;
        return {
          id: s.id,
          categoryId: s.categoryId,
          categorySlug: s.category.slug,
          categoryName: s.category.name,
          name: s.name,
          slug: s.slug,
          description: s.description,
          includes: s.includes,
          durationMin: override?.customDurationMin ?? s.durationMin,
          priceUzs: override?.customPriceUzs ?? s.priceUzs,
          baseDurationMin: s.durationMin,
          basePriceUzs: s.priceUzs,
          isPopular: s.isPopular,
          sortOrder: s.sortOrder,
        };
      }),
    });
  } catch (err) {
    console.error("GET /api/services error:", err);
    return NextResponse.json(
      { error: "Не удалось загрузить услуги" },
      { status: 500 }
    );
  }
}
