import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE_NAME = "noir_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export type UserRole = "ADMIN" | "BARBER";

export interface SessionPayload {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
  barberId: string | null;
}

function getJwtSecretBytes(): Uint8Array {
  const secret =
    process.env.JWT_SECRET?.trim() || "dev-fallback-secret-replace-in-env-32chars";
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(
  payload: SessionPayload
): Promise<string> {
  return new SignJWT({
    email: payload.email,
    name: payload.name,
    role: payload.role,
    barberId: payload.barberId,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getJwtSecretBytes());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretBytes(), {
      algorithms: ["HS256"],
    });

    const sub = typeof payload.sub === "string" ? payload.sub : "";
    const email = typeof payload.email === "string" ? payload.email : "";
    const name = typeof payload.name === "string" ? payload.name : "";
    const role =
      payload.role === "ADMIN" || payload.role === "BARBER"
        ? payload.role
        : null;
    const barberId =
      typeof payload.barberId === "string" ? payload.barberId : null;

    if (!sub || !email || !role) {
      return null;
    }

    return { sub, email, name, role, barberId };
  } catch {
    return null;
  }
}
