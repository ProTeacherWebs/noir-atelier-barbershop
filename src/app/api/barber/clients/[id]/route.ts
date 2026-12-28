import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { handleAuthError, requireBarber } from "@/lib/auth/guards";
import { utcToTashkentDateStr, utcToTashkentTimeStr } from "@/lib/time";

export const dynamic = "force-dynamic";

const noteSchema = z.object({
  note: z.string().max(2000, "Заметка не должна превышать 2000 символов"),
});

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireBarber();
    const { id: clientId } = await params;

    const visits = await prisma.booking.findMany({
      where: {
        clientId,
        barberId: session.barberId,
      },
      include: {
        service: { select: { name: true } },
      },
      orderBy: { startsAt: "desc" },
    });

    if (visits.length === 0) {
      return NextResponse.json(
        { error: "Клиент не найден среди ваших записей" },
        { status: 404 }
      );
    }

    const [client, note] = await Promise.all([
      prisma.client.findUnique({
        where: { id: clientId },
        select: {
          id: true,
          name: true,
          phone: true,
          telegramUsername: true,
        },
      }),
      prisma.clientBarberNote.findUnique({
        where: {
          clientId_barberId: {
            clientId,
            barberId: session.barberId,
          },
        },
      }),
    ]);

    if (!client) {
      return NextResponse.json({ error: "Клиент не найден" }, { status: 404 });
    }

    return NextResponse.json({
      client,
      note: note?.note ?? "",
      noteUpdatedAt: note?.updatedAt.toISOString() ?? null,
      visits: visits.map((v) => ({
        id: v.id,
        date: utcToTashkentDateStr(v.startsAt),
        time: utcToTashkentTimeStr(v.startsAt),
        status: v.status,
        priceUzs: v.priceUzs,
        durationMin: v.durationMin,
        serviceName: v.service.name,
        clientComment: v.clientComment,
      })),
    });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("GET /api/barber/clients/[id] error:", err);
    return NextResponse.json(
      { error: "Не удалось загрузить карточку клиента" },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireBarber();
    const { id: clientId } = await params;

    const raw: unknown = await request.json().catch(() => null);
    const parsed = noteSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Некорректная заметка" },
        { status: 400 }
      );
    }

    // Проверка RBAC: клиент должен иметь хотя бы одну запись к этому мастеру
    const visitsCount = await prisma.booking.count({
      where: {
        clientId,
        barberId: session.barberId,
      },
    });
    if (visitsCount === 0) {
      return NextResponse.json(
        { error: "Клиент не найден среди ваших записей" },
        { status: 404 }
      );
    }

    const saved = await prisma.clientBarberNote.upsert({
      where: {
        clientId_barberId: {
          clientId,
          barberId: session.barberId,
        },
      },
      update: { note: parsed.data.note },
      create: {
        clientId,
        barberId: session.barberId,
        note: parsed.data.note,
      },
    });

    return NextResponse.json({
      note: saved.note,
      noteUpdatedAt: saved.updatedAt.toISOString(),
    });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("PUT /api/barber/clients/[id] error:", err);
    return NextResponse.json(
      { error: "Не удалось сохранить заметку" },
      { status: 500 }
    );
  }
}
