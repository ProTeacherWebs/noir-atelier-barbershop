import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { handleAuthError, requireBarber } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireBarber();
    const { id } = await params;

    const result = await prisma.scheduleException.deleteMany({
      where: {
        id,
        barberId: session.barberId,
      },
    });

    if (result.count === 0) {
      return NextResponse.json(
        { error: "Исключение не найдено" },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("DELETE /api/barber/schedule/exceptions/[id] error:", err);
    return NextResponse.json(
      { error: "Не удалось удалить исключение" },
      { status: 500 }
    );
  }
}
