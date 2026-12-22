import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { setSessionCookie, type SessionPayload } from "@/lib/auth";

const loginSchema = z.union([
  z.object({
    demoUserId: z.enum(["usr-alex", "usr-maya", "usr-jordan"]),
  }),
  z.object({
    email: z.string().email(),
    password: z.string().min(6),
  }),
]);

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please provide valid credentials." },
        { status: 400 }
      );
    }

    const db = await getDb();
    let userRow;

    if ("demoUserId" in parsed.data) {
      const rows = await db
        .select()
        .from(users)
        .where(eq(users.id, parsed.data.demoUserId));
      userRow = rows[0];
    } else {
      const email = parsed.data.email.trim().toLowerCase();
      const rows = await db.select().from(users).where(eq(users.email, email));
      const candidate = rows[0];
      if (candidate) {
        const ok = await bcrypt.compare(
          parsed.data.password,
          candidate.passwordHash
        );
        if (ok) userRow = candidate;
      }
    }

    if (!userRow || userRow.role === "ai") {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    await db
      .update(users)
      .set({ lastSeenAt: new Date() })
      .where(eq(users.id, userRow.id));

    const payload: SessionPayload = {
      userId: userRow.id,
      email: userRow.email,
      name: userRow.name,
      title: userRow.title,
      avatarColor: userRow.avatarColor,
      role: userRow.role === "admin" ? "admin" : "member",
    };

    await setSessionCookie(payload);
    return NextResponse.json({ user: payload });
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "Authentication failed." },
      { status: 500 }
    );
  }
}
