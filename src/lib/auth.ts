import { SignJWT, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  title: string;
  avatarColor: string;
  role: "member" | "admin";
}

const SESSION_COOKIE_NAME = "relay_session";

function getSecretKey(): Uint8Array {
  const secret =
    process.env.AUTH_SECRET ||
    "relay-ai-dev-secret-change-in-production-min-32-chars";
  return new TextEncoder().encode(secret);
}

async function isHttpsRequest(): Promise<boolean> {
  try {
    const h = await headers();
    const proto = h.get("x-forwarded-proto");
    if (proto) return proto.split(",")[0].trim() === "https";
    const host = h.get("host") ?? "";
    if (host.startsWith("localhost") || host.startsWith("127.0.0.1")) {
      return false;
    }
  } catch {
    // ignore outside request context
  }
  return Boolean(
    process.env.VERCEL === "1" ||
      process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://")
  );
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      typeof payload.userId === "string" &&
      typeof payload.email === "string" &&
      typeof payload.name === "string" &&
      (payload.role === "member" || payload.role === "admin")
    ) {
      return {
        userId: payload.userId,
        email: payload.email,
        name: payload.name,
        title:
          typeof payload.title === "string"
            ? payload.title
            : "Full-Stack Engineer",
        avatarColor:
          typeof payload.avatarColor === "string"
            ? payload.avatarColor
            : "#6366f1",
        role: payload.role,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function setSessionCookie(payload: SessionPayload): Promise<void> {
  const token = await signSessionToken(payload);
  const cookieStore = await cookies();
  const secure = await isHttpsRequest();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}
