import { and, asc, desc, eq, gt, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import {
  channels,
  channelTasks,
  messageReactions,
  messages,
  typingEvents,
  users,
} from "@/db/schema";

export interface UserSummaryDTO {
  id: string;
  email: string;
  name: string;
  title: string;
  avatarColor: string;
  role: string;
  online: boolean;
}

export interface ChannelDTO {
  id: string;
  slug: string;
  name: string;
  description: string;
  type: string;
  dmKey: string | null;
}

export interface ReactionGroupDTO {
  emoji: string;
  count: number;
  userIds: string[];
}

export interface MessageDTO {
  id: string;
  channelId: string;
  userId: string;
  parentId: string | null;
  authorName: string;
  authorTitle: string;
  authorColor: string;
  isAi: boolean;
  aiModel: string | null;
  content: string;
  pinned: boolean;
  editedAt: string | null;
  createdAt: string;
  replyCount: number;
  reactions: ReactionGroupDTO[];
}

export interface TaskDTO {
  id: string;
  channelId: string;
  title: string;
  assigneeName: string;
  priority: string;
  status: string;
  createdAt: string;
}

export function createDmChannelKey(userA: string, userB: string): string {
  return [userA, userB].sort().join("__");
}

export async function getUsersRoster(): Promise<UserSummaryDTO[]> {
  const db = await getDb();
  const rows = await db.select().from(users).orderBy(asc(users.name));
  const cutoff = Date.now() - 35_000;

  return rows.map((u) => ({
    id: u.id,
    email: u.email,
    name: u.name,
    title: u.title,
    avatarColor: u.avatarColor,
    role: u.role,
    online: u.role === "ai" || u.lastSeenAt.getTime() >= cutoff,
  }));
}

export async function getVisibleChannels(
  currentUserId?: string
): Promise<ChannelDTO[]> {
  const db = await getDb();
  const rows = await db.select().from(channels).orderBy(asc(channels.createdAt));

  return rows
    .filter((c) => {
      if (c.type !== "dm") return true;
      if (!currentUserId || !c.dmKey) return false;
      return c.dmKey.split("__").includes(currentUserId);
    })
    .map((c) => ({
      id: c.id,
      slug: c.slug,
      name: c.name,
      description: c.description,
      type: c.type,
      dmKey: c.dmKey,
    }));
}

export async function getChannelMessages(
  channelId: string,
  parentId: string | null = null
): Promise<MessageDTO[]> {
  const db = await getDb();

  const allInChannel = await db
    .select()
    .from(messages)
    .where(eq(messages.channelId, channelId))
    .orderBy(asc(messages.createdAt));

  const replyCounts = new Map<string, number>();
  for (const m of allInChannel) {
    if (m.parentId) {
      replyCounts.set(m.parentId, (replyCounts.get(m.parentId) ?? 0) + 1);
    }
  }

  const targetMessages = allInChannel.filter((m) =>
    parentId === null ? m.parentId === null : m.parentId === parentId
  );

  const userRows = await db.select().from(users);
  const userMap = new Map(userRows.map((u) => [u.id, u]));

  const reactionRows = await db.select().from(messageReactions);
  const reactionsByMessage = new Map<string, Map<string, string[]>>();

  for (const rx of reactionRows) {
    let emojiMap = reactionsByMessage.get(rx.messageId);
    if (!emojiMap) {
      emojiMap = new Map();
      reactionsByMessage.set(rx.messageId, emojiMap);
    }
    const list = emojiMap.get(rx.emoji) ?? [];
    list.push(rx.userId);
    emojiMap.set(rx.emoji, list);
  }

  return targetMessages.map((m) => {
    const author = userMap.get(m.userId);
    const emojiMap = reactionsByMessage.get(m.id);
    const reactions: ReactionGroupDTO[] = emojiMap
      ? Array.from(emojiMap.entries()).map(([emoji, userIds]) => ({
          emoji,
          count: userIds.length,
          userIds,
        }))
      : [];

    return {
      id: m.id,
      channelId: m.channelId,
      userId: m.userId,
      parentId: m.parentId,
      authorName: author?.name ?? "Team Member",
      authorTitle: author?.title ?? "Engineer",
      authorColor: author?.avatarColor ?? "#6366f1",
      isAi: m.isAi,
      aiModel: m.aiModel,
      content: m.content,
      pinned: m.pinned,
      editedAt: m.editedAt ? m.editedAt.toISOString() : null,
      createdAt: m.createdAt.toISOString(),
      replyCount: replyCounts.get(m.id) ?? 0,
      reactions,
    };
  });
}

export async function getActiveTypers(
  channelId: string
): Promise<Array<{ userId: string; userName: string }>> {
  const db = await getDb();
  const now = new Date();
  const rows = await db
    .select()
    .from(typingEvents)
    .where(
      and(
        eq(typingEvents.channelId, channelId),
        gt(typingEvents.expiresAt, now)
      )
    );
  return rows.map((r) => ({ userId: r.userId, userName: r.userName }));
}

export async function getChannelTasks(channelId: string): Promise<TaskDTO[]> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(channelTasks)
    .where(eq(channelTasks.channelId, channelId))
    .orderBy(desc(channelTasks.createdAt));

  return rows.map((t) => ({
    id: t.id,
    channelId: t.channelId,
    title: t.title,
    assigneeName: t.assigneeName,
    priority: t.priority,
    status: t.status,
    createdAt: t.createdAt.toISOString(),
  }));
}

export async function searchWorkspaceMessages(query: string) {
  const db = await getDb();
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const [msgRows, chRows, userRows] = await Promise.all([
    db
      .select()
      .from(messages)
      .where(isNull(messages.parentId))
      .orderBy(desc(messages.createdAt)),
    db.select().from(channels),
    db.select().from(users),
  ]);

  const chMap = new Map(chRows.map((c) => [c.id, c]));
  const uMap = new Map(userRows.map((u) => [u.id, u]));

  return msgRows
    .filter((m) => m.content.toLowerCase().includes(q))
    .slice(0, 15)
    .map((m) => ({
      id: m.id,
      channelId: m.channelId,
      channelName: chMap.get(m.channelId)?.name ?? "channel",
      authorName: uMap.get(m.userId)?.name ?? "Member",
      content: m.content,
      createdAt: m.createdAt.toISOString(),
    }));
}
