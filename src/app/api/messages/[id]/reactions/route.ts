import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { messageReactions } from "@/db/schema";
import { getSession } from "@/lib/auth";

const reactionSchema = z.object({
  emoji: z.string().min(1).max(16),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Sign in required." }, { status: 401 });
    }

    const { id: messageId } = await context.params;
    const body = await req.json();
    const parsed = reactionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid emoji." }, { status: 400 });
    }

    const db = await getDb();
    const existing = await db
      .select()
      .from(messageReactions)
      .where(
        and(
          eq(messageReactions.messageId, messageId),
          eq(messageReactions.userId, session.userId),
          eq(messageReactions.emoji, parsed.data.emoji)
        )
      );

    if (existing[0]) {
      await db
        .delete(messageReactions)
        .where(eq(messageReactions.id, existing[0].id));
      return NextResponse.json({ added: false });
    }

    await db.insert(messageReactions).values({
      id: `rx-${crypto.randomUUID().slice(0, 10)}`,
      messageId,
      userId: session.userId,
      emoji: parsed.data.emoji,
    });

    return NextResponse.json({ added: true });
  } catch (error) {
    console.error("POST /api/messages/[id]/reactions error:", error);
    return NextResponse.json(
      { error: "Failed to toggle reaction." },
      { status: 500 }
    );
  }
}
