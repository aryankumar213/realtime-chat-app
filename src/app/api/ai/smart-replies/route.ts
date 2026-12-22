import { NextResponse } from "next/server";
import { z } from "zod";
import { buildSmartRepliesHeuristic } from "@/lib/ai";
import { getChannelMessages } from "@/lib/chat";

const smartReplySchema = z.object({
  channelId: z.string().min(1),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = smartReplySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ replies: [] }, { status: 400 });
    }

    const msgs = await getChannelMessages(parsed.data.channelId, null);
    const last = msgs[msgs.length - 1];
    const replies = buildSmartRepliesHeuristic(
      last
        ? {
            authorName: last.authorName,
            isAi: last.isAi,
            content: last.content,
          }
        : undefined
    );

    return NextResponse.json({ replies });
  } catch (error) {
    console.error("POST /api/ai/smart-replies error:", error);
    return NextResponse.json({ replies: [] });
  }
}
