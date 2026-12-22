import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { messages, typingEvents, users } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { hasAiMention } from "@/lib/ai";
import { getChannelMessages } from "@/lib/chat";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const channelId = searchParams.get("channelId");
    const parentId = searchParams.get("parentId");
    if (!channelId) {
      return NextResponse.json(
        { error: "channelId is required." },
        { status: 400 }
      );
    }

    const list = await getChannelMessages(channelId, parentId || null);
    return NextResponse.json({ messages: list });
  } catch (error) {
    console.error("GET /api/messages error:", error);
    return NextResponse.json(
      { error: "Failed to load messages." },
      { status: 500 }
    );
  }
}

const createMessageSchema = z.object({
  channelId: z.string().min(1),
  parentId: z.string().nullable().optional(),
  content: z.string().min(1).max(4000),
});

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Sign in required." }, { status: 401 });
    }

    const body = await req.json();
    const parsed = createMessageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Message content is required." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const id = `msg-${crypto.randomUUID().slice(0, 12)}`;
    const content = parsed.data.content.trim();

    await db.insert(messages).values({
      id,
      channelId: parsed.data.channelId,
      userId: session.userId,
      parentId: parsed.data.parentId ?? null,
      content,
      isAi: false,
      pinned: false,
    });

    // Clear typing indicator & refresh presence heartbeat
    await Promise.all([
      db
        .delete(typingEvents)
        .where(
          and(
            eq(typingEvents.channelId, parsed.data.channelId),
            eq(typingEvents.userId, session.userId)
          )
        ),
      db
        .update(users)
        .set({ lastSeenAt: new Date() })
        .where(eq(users.id, session.userId)),
    ]);

    const shouldTriggerAi =
      parsed.data.channelId === "ch-relay-ai" || hasAiMention(content);

    return NextResponse.json(
      { id, shouldTriggerAi },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/messages error:", error);
    return NextResponse.json(
      { error: "Failed to post message." },
      { status: 500 }
    );
  }
}
