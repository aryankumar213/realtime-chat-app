import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { typingEvents, users } from "@/db/schema";
import { getSession } from "@/lib/auth";

const typingSchema = z.object({
  channelId: z.string().min(1),
});

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ ok: false }, { status: 401 });
    }

    const body = await req.json();
    const parsed = typingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "channelId required." }, { status: 400 });
    }

    const db = await getDb();
    const expiresAt = new Date(Date.now() + 4500);

    await db
      .insert(typingEvents)
      .values({
        channelId: parsed.data.channelId,
        userId: session.userId,
        userName: session.name,
        expiresAt,
      })
      .onConflictDoUpdate({
        target: [typingEvents.channelId, typingEvents.userId],
        set: { userName: session.name, expiresAt },
      });

    await db
      .update(users)
      .set({ lastSeenAt: new Date() })
      .where(eq(users.id, session.userId));

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("POST /api/realtime/typing error:", error);
    return NextResponse.json({ error: "Typing update failed." }, { status: 500 });
  }
}
