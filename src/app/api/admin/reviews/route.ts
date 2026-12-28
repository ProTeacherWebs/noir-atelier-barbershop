import { NextResponse } from "next/server";
import prisma from "@/lib/db";
import { handleAuthError, requireAdmin } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdmin();
    const reviews = await prisma.review.findMany({
      include: {
        barber: { select: { id: true, name: true, grade: true } },
        client: { select: { id: true, name: true, phone: true } },
        booking: {
          select: {
            id: true,
            service: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ reviews });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("GET /api/admin/reviews error:", err);
    return NextResponse.json({ error: "Ошибка загрузки отзывов" }, { status: 500 });
  }
}
