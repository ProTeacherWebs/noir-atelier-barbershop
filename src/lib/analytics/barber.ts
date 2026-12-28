import prisma from "@/lib/db";
import { getAdminAnalytics } from "./admin";
import { formatReviewDateRu } from "@/lib/format";

export interface BarberPersonalStatsResult {
  range: { from: string; to: string };
  summary: {
    totalBookings: number;
    completedCount: number;
    confirmedCount: number;
    pendingCount: number;
    cancelledCount: number;
    noShowCount: number;
    cancelRatePct: number;
    noShowRatePct: number;
    actualRevenueUzs: number;
    projectedRevenueUzs: number;
    utilizationPct: number;
    uniqueClientsCount: number;
    returningClientsCount: number;
    retentionRatePct: number;
    averageRating: number;
    totalReviewsCount: number;
  };
  dailySeries: Array<{
    date: string;
    label: string;
    bookings: number;
    actualRevenueUzs: number;
    projectedRevenueUzs: number;
  }>;
  popularServices: Array<{
    serviceId: string;
    name: string;
    count: number;
    revenueUzs: number;
  }>;
  reviews: Array<{
    id: string;
    rating: number;
    comment: string | null;
    adminReply: string | null;
    isPublished: boolean;
    clientName: string;
    serviceName: string;
    dateLabel: string;
  }>;
}

export async function getBarberPersonalStats(params: {
  barberId: string;
  fromDateStr: string;
  toDateStr: string;
}): Promise<BarberPersonalStatsResult> {
  const { barberId, fromDateStr, toDateStr } = params;

  const [analytics, reviews] = await Promise.all([
    getAdminAnalytics({ fromDateStr, toDateStr, barberId }),
    prisma.review.findMany({
      where: { barberId },
      include: {
        client: { select: { name: true } },
        booking: {
          select: {
            service: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const totalReviewsCount = reviews.length;
  const averageRating =
    totalReviewsCount > 0
      ? Number(
          (
            reviews.reduce((sum, r) => sum + r.rating, 0) / totalReviewsCount
          ).toFixed(2)
        )
      : 5.0;

  return {
    range: { from: fromDateStr, to: toDateStr },
    summary: {
      totalBookings: analytics.summary.totalBookings,
      completedCount: analytics.summary.completedCount,
      confirmedCount: analytics.summary.confirmedCount,
      pendingCount: analytics.summary.pendingCount,
      cancelledCount: analytics.summary.cancelledCount,
      noShowCount: analytics.summary.noShowCount,
      cancelRatePct: analytics.summary.cancelRatePct,
      noShowRatePct: analytics.summary.noShowRatePct,
      actualRevenueUzs: analytics.summary.actualRevenueUzs,
      projectedRevenueUzs: analytics.summary.projectedRevenueUzs,
      utilizationPct: analytics.summary.averageUtilizationPct,
      uniqueClientsCount: analytics.summary.uniqueClientsCount,
      returningClientsCount: analytics.summary.returningClientsCount,
      retentionRatePct: analytics.summary.retentionRatePct,
      averageRating,
      totalReviewsCount,
    },
    dailySeries: analytics.dailySeries,
    popularServices: analytics.popularServices,
    reviews: reviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      adminReply: r.adminReply,
      isPublished: r.isPublished,
      clientName: r.client.name,
      serviceName: r.booking?.service.name ?? "Визит в NOIR ATELIER",
      dateLabel: formatReviewDateRu(r.createdAt),
    })),
  };
}
