import fs from "fs";
import path from "path";
import prisma from "@/lib/db";
import { findNextAvailableSlots } from "@/lib/booking/slots";
import { formatReviewDateRu } from "@/lib/format";
import { formatSlotLabel, getTashkentTodayStr } from "@/lib/time";
import type {
  BarberItem,
  BarberServiceOverride,
  ReviewItem,
  ServiceCategoryItem,
  ServiceItem,
} from "@/lib/mock-data";

const FALLBACK_AVATARS = [
  "/images/barber-timur.jpg",
  "/images/barber-ruslan.jpg",
  "/images/barber-aziz.jpg",
  "/images/barber-dmitry.jpg",
];

const FALLBACK_PORTFOLIO = [
  "/images/hero-atelier.jpg",
  "/images/craft-tools.jpg",
  "/images/atmosphere-lounge.jpg",
];

const assetExistsCache = new Map<string, boolean>();

export function resolveSafeImageUrl(
  url: string,
  fallbackKind: "avatar" | "portfolio" = "avatar",
  fallbackIndex = 0
): string {
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  const normalized = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  if (normalized.startsWith("/images/") || normalized.startsWith("/uploads/")) {
    let exists = assetExistsCache.get(normalized);
    if (exists === undefined) {
      const relative = normalized.replace(/^\/+/, "");
      const fullPath = path.join(process.cwd(), "public", relative);
      exists = fs.existsSync(fullPath);
      assetExistsCache.set(normalized, exists);
    }
    if (exists) {
      return normalized;
    }
  }

  const pool =
    fallbackKind === "avatar" ? FALLBACK_AVATARS : FALLBACK_PORTFOLIO;
  return pool[Math.abs(fallbackIndex) % pool.length] ?? FALLBACK_AVATARS[0];
}

export interface PublicLandingStats {
  label: string;
  value: string;
}

export interface PublicCatalogData {
  categories: ServiceCategoryItem[];
  services: ServiceItem[];
  barbers: BarberItem[];
  reviews: ReviewItem[];
  stats: PublicLandingStats[];
  averageRating: number;
}

export async function getPublicCatalogData(): Promise<PublicCatalogData> {
  const now = new Date();
  const todayStr = getTashkentTodayStr(now);

  const [dbCategories, dbServices, dbBarbers, dbReviews] = await Promise.all([
    prisma.serviceCategory.findMany({
      orderBy: { sortOrder: "asc" },
    }),
    prisma.service.findMany({
      where: { isActive: true },
      include: { category: { select: { slug: true } } },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.barber.findMany({
      where: { isActive: true },
      include: {
        portfolio: { orderBy: { sortOrder: "asc" } },
        barberServices: true,
        workingHours: true,
        reviews: {
          where: { isPublished: true },
          select: { rating: true },
        },
      },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.review.findMany({
      where: { isPublished: true },
      include: {
        barber: { select: { id: true, name: true, slug: true } },
        client: { select: { name: true } },
        booking: {
          select: {
            service: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 12,
    }),
  ]);

  const categories: ServiceCategoryItem[] = dbCategories.map((cat) => ({
    id: cat.id,
    name: cat.name,
    slug: cat.slug,
    sortOrder: cat.sortOrder,
  }));

  const services: ServiceItem[] = dbServices.map((srv) => ({
    id: srv.id,
    categoryId: srv.categoryId,
    categorySlug: srv.category.slug,
    name: srv.name,
    slug: srv.slug,
    description: srv.description,
    durationMin: srv.durationMin,
    priceUzs: srv.priceUzs,
    isPopular: srv.isPopular,
    sortOrder: srv.sortOrder,
    includes: srv.includes,
  }));

  const nextSlotResults = await Promise.all(
    dbBarbers.map((barber) => {
      const firstServiceId = barber.barberServices[0]?.serviceId;
      return findNextAvailableSlots({
        barberId: barber.id,
        serviceId: firstServiceId,
        daysAhead: 14,
        limit: 1,
        now,
      });
    })
  );

  const barbers: BarberItem[] = dbBarbers.map((barber, index) => {
    const firstSlot = nextSlotResults[index]?.firstSlot ?? null;
    const reviewsCount = barber.reviews.length;
    const avgRating =
      reviewsCount > 0
        ? barber.reviews.reduce((sum, r) => sum + r.rating, 0) / reviewsCount
        : 5.0;

    const weeklyDayOffRow = barber.workingHours.find((wh) => !wh.isWorking);
    const serviceOverrides: Record<string, BarberServiceOverride> = {};
    for (const bs of barber.barberServices) {
      if (bs.customPriceUzs !== null || bs.customDurationMin !== null) {
        serviceOverrides[bs.serviceId] = {
          ...(bs.customPriceUzs !== null ? { priceUzs: bs.customPriceUzs } : {}),
          ...(bs.customDurationMin !== null
            ? { durationMin: bs.customDurationMin }
            : {}),
        };
      }
    }

    return {
      id: barber.id,
      slug: barber.slug,
      name: barber.name,
      grade: barber.grade,
      experienceYears: barber.experienceYears,
      rating: Number(avgRating.toFixed(2)),
      reviewsCount,
      bio: barber.bio,
      approach: barber.approach,
      specialties: barber.specialties,
      avatarUrl: resolveSafeImageUrl(barber.avatarUrl, "avatar", index),
      nextSlotLabel: firstSlot
        ? formatSlotLabel(firstSlot.date, firstSlot.time, todayStr)
        : "Уточнить слот",
      nextSlotDate: firstSlot?.date ?? todayStr,
      nextSlotTime: firstSlot?.time ?? "",
      weeklyDayOff: weeklyDayOffRow?.dayOfWeek ?? -1,
      sortOrder: barber.sortOrder,
      isActive: barber.isActive,
      serviceIds: barber.barberServices.map((bs) => bs.serviceId),
      serviceOverrides,
      portfolio: barber.portfolio.map((img, pIdx) => ({
        id: img.id,
        imageUrl: resolveSafeImageUrl(img.imageUrl, "portfolio", pIdx),
        caption: img.caption ?? `${barber.name} — работа в NOIR ATELIER`,
        sortOrder: img.sortOrder,
      })),
    };
  });

  const reviews: ReviewItem[] = dbReviews.map((rev) => ({
    id: rev.id,
    barberId: rev.barber.id,
    barberName: rev.barber.name,
    barberSlug: rev.barber.slug,
    clientName: rev.client.name,
    serviceName: rev.booking?.service.name ?? "Визит в NOIR ATELIER",
    rating: rev.rating,
    comment: rev.comment ?? "",
    dateLabel: formatReviewDateRu(rev.createdAt),
    adminReply: rev.adminReply ?? undefined,
  }));

  const averageRating =
    reviews.length > 0
      ? Number(
          (
            reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
          ).toFixed(2)
        )
      : 4.98;

  const stats: PublicLandingStats[] = [
    { label: "Средний рейтинг", value: averageRating.toFixed(2) },
    { label: "Выполнено стрижек", value: "12 400+" },
    {
      label: "Ведущих мастеров",
      value: String(barbers.length).padStart(2, "0"),
    },
    { label: "Двойных записей", value: "00" },
  ];

  return {
    categories,
    services,
    barbers,
    reviews,
    stats,
    averageRating,
  };
}

export async function getPublicBarberBySlug(slug: string) {
  const catalog = await getPublicCatalogData();
  const barber = catalog.barbers.find((b) => b.slug === slug) ?? null;
  if (!barber) return null;

  const barberServices = catalog.services.filter((service) =>
    barber.serviceIds.includes(service.id)
  );
  const reviews = catalog.reviews.filter((rev) => rev.barberId === barber.id);
  const otherBarbers = catalog.barbers
    .filter((item) => item.id !== barber.id)
    .slice(0, 3);

  return {
    barber,
    barberServices,
    reviews,
    otherBarbers,
    allServices: catalog.services,
  };
}
