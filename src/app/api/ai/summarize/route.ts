import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { channels, channelTasks } from "@/db/schema";
import { getSession } from "@/lib/auth";
import {
  extractActionItemsHeuristic,
  streamAiResponse,
} from "@/lib/ai";
import { getChannelMessages, getChannelTasks } from "@/lib/chat";

const summarizeSchema = z.object({
  channelId: z.string().min(1),
  extractTasks: z.boolean().default(false),
});

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Sign in required." }, { status: 401 });
    }

    const body = await req.json();
    const parsed = summarizeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "channelId is required." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const chRows = await db
      .select()
      .from(channels)
      .where(eq(channels.id, parsed.data.channelId));
    const channelName = chRows[0]?.name ?? "general";

    const channelMsgs = await getChannelMessages(parsed.data.channelId, null);

    let summary = "";
    for await (const chunk of streamAiResponse({
      prompt: "summarize key decisions, active blockers, and next steps",
      channelName,
      history: channelMsgs.map((m) => ({
        authorName: m.authorName,
        isAi: m.isAi,
        content: m.content,
      })),
    })) {
      summary += chunk.token;
    }

    let addedTasksCount = 0;
    if (parsed.data.extractTasks) {
      const existingTasks = await getChannelTasks(parsed.data.channelId);
      const existingTitles = new Set(
        existingTasks.map((t) => t.title.toLowerCase())
      );

      const candidates = extractActionItemsHeuristic(
        channelMsgs.map((m) => ({
          id: m.id,
          authorName: m.authorName,
          isAi: m.isAi,
          content: m.content,
        }))
      );

      for (const task of candidates) {
        if (!existingTitles.has(task.title.toLowerCase())) {
          await db.insert(channelTasks).values({
            id: `task-${crypto.randomUUID().slice(0, 8)}`,
            channelId: parsed.data.channelId,
            title: task.title,
            assigneeName: task.assigneeName,
            priority: task.priority,
            status: "todo",
            sourceMessageId: task.sourceMessageId,
          });
          addedTasksCount += 1;
        }
      }
    }

    const updatedTasks = await getChannelTasks(parsed.data.channelId);
    return NextResponse.json({
      summary,
      addedTasksCount,
      tasks: updatedTasks,
    });
  } catch (error) {
    console.error("POST /api/ai/summarize error:", error);
    return NextResponse.json(
      { error: "Failed to summarize channel." },
      { status: 500 }
    );
  }
}
