import {
  getActiveTypers,
  getChannelMessages,
  getChannelTasks,
  getUsersRoster,
} from "@/lib/chat";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const channelId = searchParams.get("channelId") || "ch-general";
  const threadParentId = searchParams.get("parentId") || null;

  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setInterval> | null = null;
  let closed = false;
  let lastHash = "";

  const stream = new ReadableStream({
    async start(controller) {
      const pushSnapshot = async (force = false) => {
        if (closed) return;
        try {
          const [messages, threadMessages, typers, tasks, users] =
            await Promise.all([
              getChannelMessages(channelId, null),
              threadParentId
                ? getChannelMessages(channelId, threadParentId)
                : Promise.resolve([]),
              getActiveTypers(channelId),
              getChannelTasks(channelId),
              getUsersRoster(),
            ]);

          const payload = {
            channelId,
            messages,
            threadMessages,
            typers,
            tasks,
            users,
            ts: Date.now(),
          };

          const signature = JSON.stringify({
            messages,
            threadMessages,
            typers,
            tasks,
            online: users.map((u) => [u.id, u.online]),
          });

          if (force || signature !== lastHash) {
            lastHash = signature;
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify(payload)}\n\n`)
            );
          }
        } catch {
          // ignore closed stream errors
        }
      };

      await pushSnapshot(true);
      timer = setInterval(() => void pushSnapshot(false), 1200);
    },
    cancel() {
      closed = true;
      if (timer) clearInterval(timer);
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
