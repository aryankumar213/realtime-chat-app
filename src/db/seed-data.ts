import bcrypt from "bcryptjs";
import { count } from "drizzle-orm";
import type { RelayDb } from "./index";
import {
  users,
  channels,
  messages,
  messageReactions,
  channelTasks,
} from "./schema";

export async function seedDatabase(db: RelayDb): Promise<void> {
  const existingChannels = await db.select({ value: count() }).from(channels);
  if ((existingChannels[0]?.value ?? 0) > 0) {
    return;
  }

  const now = Date.now();
  const minsAgo = (m: number) => new Date(now - m * 60_000);
  const demoPassHash = await bcrypt.hash("RelayDemo2026!", 10);

  await db
    .insert(users)
    .values([
      {
        id: "usr-alex",
        email: "alex@relay.ai",
        name: "Alex Chen",
        title: "Staff Full-Stack Eng",
        avatarColor: "#6366f1",
        passwordHash: demoPassHash,
        role: "admin",
        lastSeenAt: minsAgo(0),
      },
      {
        id: "usr-maya",
        email: "maya@relay.ai",
        name: "Maya Patel",
        title: "Product Lead",
        avatarColor: "#22d3ee",
        passwordHash: demoPassHash,
        role: "member",
        lastSeenAt: minsAgo(0),
      },
      {
        id: "usr-jordan",
        email: "jordan@relay.ai",
        name: "Jordan Kim",
        title: "Design Systems",
        avatarColor: "#10b981",
        passwordHash: demoPassHash,
        role: "member",
        lastSeenAt: minsAgo(2),
      },
      {
        id: "usr-relay-ai",
        email: "copilot@relay.ai",
        name: "Relay AI",
        title: "Built-in Workspace Copilot",
        avatarColor: "#a855f7",
        passwordHash: demoPassHash,
        role: "ai",
        lastSeenAt: minsAgo(0),
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(channels)
    .values([
      {
        id: "ch-general",
        slug: "general",
        name: "general",
        description:
          "Team announcements, daily standups, and @RelayAI workspace catch-ups.",
        type: "public",
        createdBy: "usr-alex",
      },
      {
        id: "ch-engineering",
        slug: "engineering",
        name: "engineering",
        description:
          "Architecture reviews, Postgres SSE streaming, and production debugging.",
        type: "public",
        createdBy: "usr-alex",
      },
      {
        id: "ch-ai-lab",
        slug: "ai-lab",
        name: "ai-lab",
        description:
          "Token streaming, context window summarization, and action-item extraction.",
        type: "public",
        createdBy: "usr-maya",
      },
      {
        id: "ch-product-launch",
        slug: "product-launch",
        name: "product-launch",
        description:
          "v2.0 launch checklist, QA sign-offs, and customer onboarding milestones.",
        type: "public",
        createdBy: "usr-maya",
      },
      {
        id: "ch-relay-ai",
        slug: "relay-ai",
        name: "Relay AI Copilot",
        description:
          "Private 1-on-1 AI engineering & productivity assistant with streaming replies.",
        type: "ai",
        createdBy: "usr-relay-ai",
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(messages)
    .values([
      {
        id: "msg-gen-1",
        channelId: "ch-general",
        userId: "usr-maya",
        parentId: null,
        content:
          "Morning team! Welcome to **Relay AI** — our real-time workspace. We're shipping the v2.0 release today. Drop any blockers below or mention `@RelayAI` for an instant summary.",
        isAi: false,
        pinned: true,
        createdAt: minsAgo(48),
      },
      {
        id: "msg-gen-2",
        channelId: "ch-general",
        userId: "usr-alex",
        parentId: null,
        content:
          "SSE real-time sync is live across channels and threads. Tested two concurrent sessions and message latency is under 120ms. I still need to wire up the final rate-limit check on `/api/ai/respond` before 5 PM.",
        isAi: false,
        pinned: false,
        createdAt: minsAgo(36),
      },
      {
        id: "msg-gen-3",
        channelId: "ch-general",
        userId: "usr-jordan",
        parentId: null,
        content:
          "Dark obsidian theme and `Cmd+K` command palette are ready for QA! @Maya can you verify the thread drawer contrast on mobile?",
        isAi: false,
        pinned: false,
        createdAt: minsAgo(24),
      },
      {
        id: "msg-gen-3-r1",
        channelId: "ch-general",
        userId: "usr-maya",
        parentId: "msg-gen-3",
        content:
          "Checked on iPhone & desktop — the thread panel looks super crisp. Approved!",
        isAi: false,
        pinned: false,
        createdAt: minsAgo(18),
      },
      {
        id: "msg-gen-4",
        channelId: "ch-general",
        userId: "usr-relay-ai",
        parentId: null,
        content:
          "Here is your live **#general** catch-up:\n- **v2.0 Launch:** Shipping today; UI & `Cmd+K` palette approved by Maya.\n- **Engineering:** SSE real-time sync verified (<120ms latency).\n- **Open Action:** Alex to finalize rate-limit checks on `/api/ai/respond` before 5 PM.",
        isAi: true,
        aiModel: "relay-copilot",
        pinned: false,
        createdAt: minsAgo(12),
      },
      {
        id: "msg-eng-1",
        channelId: "ch-engineering",
        userId: "usr-alex",
        parentId: null,
        content:
          "Sharing our PostgreSQL connection pool config for Neon serverless so we avoid prepared-statement collisions:\n```ts\nconst client = postgres(databaseUrl, {\n  max: 5,\n  idle_timeout: 20,\n  prepare: false,\n});\n```",
        isAi: false,
        pinned: true,
        createdAt: minsAgo(40),
      },
      {
        id: "msg-eng-2",
        channelId: "ch-engineering",
        userId: "usr-jordan",
        parentId: null,
        content:
          "Clean! Also make sure `typing_events` expires stale rows after 4 seconds so disconnected tabs never ghost a typing indicator.",
        isAi: false,
        pinned: false,
        createdAt: minsAgo(22),
      },
      {
        id: "msg-ai-1",
        channelId: "ch-ai-lab",
        userId: "usr-maya",
        parentId: null,
        content:
          "Try tagging `@RelayAI` here with any question—like `@RelayAI explain how SSE token streaming works in Next.js`—or click **AI Summarize** in the top bar!",
        isAi: false,
        pinned: false,
        createdAt: minsAgo(15),
      },
      {
        id: "msg-copilot-1",
        channelId: "ch-relay-ai",
        userId: "usr-relay-ai",
        parentId: null,
        content:
          "Hey! I'm **Relay AI**, your built-in engineering & workspace copilot. Ask me to **debug code**, **design SQL schemas**, **draft PR summaries**, or **brainstorm system architecture**—all streamed live.",
        isAi: true,
        aiModel: "relay-copilot",
        pinned: false,
        createdAt: minsAgo(10),
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(messageReactions)
    .values([
      {
        id: "rx-1",
        messageId: "msg-gen-1",
        userId: "usr-alex",
        emoji: "🚀",
      },
      {
        id: "rx-2",
        messageId: "msg-gen-1",
        userId: "usr-jordan",
        emoji: "🚀",
      },
      {
        id: "rx-3",
        messageId: "msg-gen-2",
        userId: "usr-maya",
        emoji: "🔥",
      },
      {
        id: "rx-4",
        messageId: "msg-eng-1",
        userId: "usr-jordan",
        emoji: "⚡",
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(channelTasks)
    .values([
      {
        id: "task-1",
        channelId: "ch-general",
        title: "Finalize rate-limit check on /api/ai/respond before 5 PM",
        assigneeName: "Alex Chen",
        priority: "high",
        status: "todo",
        sourceMessageId: "msg-gen-2",
      },
      {
        id: "task-2",
        channelId: "ch-general",
        title: "Verify thread drawer mobile contrast",
        assigneeName: "Maya Patel",
        priority: "medium",
        status: "done",
        sourceMessageId: "msg-gen-3",
      },
      {
        id: "task-3",
        channelId: "ch-engineering",
        title: "Enforce 4s TTL cleanup on typing_events",
        assigneeName: "Jordan Kim",
        priority: "medium",
        status: "done",
        sourceMessageId: "msg-eng-2",
      },
    ])
    .onConflictDoNothing();
}
