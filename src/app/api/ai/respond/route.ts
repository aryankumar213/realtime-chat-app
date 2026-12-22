import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { channels, messages } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { streamAiResponse } from "@/lib/ai";
import { getChannelMessages } from "@/lib/chat";

export const dynamic = "force-dynamic";

const respondSchema = z.object({
  channelId: z.string().min(1),
  parentId: z.string().nullable().optional(),
  prompt: z.string().min(1).max(3000),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return new Response(JSON.stringify({ error: "Sign in required." }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const body = await req.json();
  const parsed = respondSchema.safeParse(body);
  if (!parsed.success) {
    return new Response(JSON.stringify({ error: "Invalid AI prompt." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const db = await getDb();
  const chRows = await db
    .select()
    .from(channels)
    .where(eq(channels.id, parsed.data.channelId));
  const channel = chRows[0];
  const channelName = channel?.name ?? "general";

  const historyMsgs = await getChannelMessages(
    parsed.data.channelId,
    parsed.data.parentId ?? null
  );

  const history = historyMsgs.map((m) => ({
    authorName: m.authorName,
    isAi: m.isAi,
    content: m.content,
  }));

  const encoder = new TextEncoder();
  const messageId = `msg-ai-${crypto.randomUUID().slice(0, 10)}`;

  const stream = new ReadableStream({
    async start(controller) {
      let fullText = "";
      let usedModel = "relay-copilot";

      try {
        for await (const chunk of streamAiResponse({
          prompt: parsed.data.prompt,
          channelName,
          history,
        })) {
          fullText += chunk.token;
          usedModel = chunk.model;
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                type: "token",
                token: chunk.token,
                messageId,
                model: usedModel,
              })}\n\n`
            )
          );
        }

        const finalContent =
          fullText.trim() ||
          "I couldn't generate a response for that prompt—try rephrasing or adding more context.";

        await db.insert(messages).values({
          id: messageId,
          channelId: parsed.data.channelId,
          userId: "usr-relay-ai",
          parentId: parsed.data.parentId ?? null,
          content: finalContent,
          isAi: true,
          aiModel: usedModel,
          pinned: false,
        });

        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({
              type: "done",
              messageId,
              model: usedModel,
              content: finalContent,
            })}\n\n`
          )
        );
      } catch (err) {
        console.error("AI stream error:", err);
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({
              type: "error",
              error: "AI response failed.",
            })}\n\n`
          )
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
