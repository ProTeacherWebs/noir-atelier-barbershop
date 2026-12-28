import { NextResponse } from "next/server";
import prisma from "@/lib/db";
import type { SessionPayload, UserRole } from "./jwt";
import { getSession } from "./session";

export class AuthError extends Error {
  readonly status: 401 | 403;

  constructor(message: string, status: 401 | 403) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

export async function requireSession(
  allowedRoles?: UserRole[]
): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) {
    throw new AuthError("Требуется авторизация", 401);
  }

  const user = await prisma.user.findUnique({
    where: { id: session.sub },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
      barber: { select: { id: true } },
    },
  });

  if (!user || !user.isActive) {
    throw new AuthError("Учётная запись неактивна или не найдена", 401);
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    throw new AuthError("Недостаточно прав доступа", 403);
  }

  return {
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    barberId: user.barber?.id ?? null,
  };
}

export async function requireAdmin(): Promise<SessionPayload> {
  return requireSession(["ADMIN"]);
}

export async function requireBarber(): Promise<
  SessionPayload & { barberId: string }
> {
  const session = await requireSession(["BARBER"]);
  if (!session.barberId) {
    throw new AuthError("К аккаунту не привязан профиль барбера", 403);
  }
  return {
    ...session,
    barberId: session.barberId,
  };
}

export function handleAuthError(err: unknown): NextResponse | null {
  if (err instanceof AuthError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  return null;
}
