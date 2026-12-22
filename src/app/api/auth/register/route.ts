import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { setSessionCookie, type SessionPayload } from "@/lib/auth";

const AVATAR_PALETTE = [
  "#6366f1",
  "#22d3ee",
  "#10b981",
  "#f59e0b",
  "#ec4899",
];

const registerSchema = z.object({
  name: z.string().min(2).max(60),
  title: z.string().min(2).max(60).optional(),
  email: z.string().email(),
  password: z.string().min(6).max(100),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Name, valid email, and password (6+ chars) are required." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const email = parsed.data.email.trim().toLowerCase();
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email));
    if (existing.length > 0) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const id = `usr-${crypto.randomUUID().slice(0, 8)}`;
    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const avatarColor =
      AVATAR_PALETTE[Math.floor(Math.random() * AVATAR_PALETTE.length)];
    const title = parsed.data.title?.trim() || "Full-Stack Developer";

    await db.insert(users).values({
      id,
      email,
      name: parsed.data.name.trim(),
      title,
      avatarColor,
      passwordHash,
      role: "member",
      lastSeenAt: new Date(),
    });

    const payload: SessionPayload = {
      userId: id,
      email,
      name: parsed.data.name.trim(),
      title,
      avatarColor,
      role: "member",
    };

    await setSessionCookie(payload);
    return NextResponse.json({ user: payload }, { status: 201 });
  } catch (error) {
    console.error("Register error:", error);
    return NextResponse.json(
      { error: "Registration failed." },
      { status: 500 }
    );
  }
}
