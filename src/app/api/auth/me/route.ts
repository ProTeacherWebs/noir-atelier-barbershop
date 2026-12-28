import { NextResponse } from "next/server";
import { handleAuthError, requireSession } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireSession();
    return NextResponse.json({
      user: {
        id: session.sub,
        email: session.email,
        name: session.name,
        role: session.role,
        barberId: session.barberId,
      },
    });
  } catch (err) {
    const authRes = handleAuthError(err);
    if (authRes) return authRes;
    console.error("GET /api/auth/me error:", err);
    return NextResponse.json(
      { error: "Не удалось проверить сессию" },
      { status: 500 }
    );
  }
}
