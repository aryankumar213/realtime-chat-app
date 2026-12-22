import {
  pgTable,
  text,
  boolean,
  timestamp,
  uniqueIndex,
  primaryKey,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  title: text("title").notNull().default("Full-Stack Engineer"),
  avatarColor: text("avatar_color").notNull().default("#6366f1"),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("member"), // 'member' | 'admin' | 'ai'
  lastSeenAt: timestamp("last_seen_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const channels = pgTable("channels", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  type: text("type").notNull().default("public"), // 'public' | 'dm' | 'ai'
  dmKey: text("dm_key").unique(),
  createdBy: text("created_by").references(() => users.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const messages = pgTable("messages", {
  id: text("id").primaryKey(),
  channelId: text("channel_id")
    .notNull()
    .references(() => channels.id, { onDelete: "cascade" }),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  parentId: text("parent_id"), // null = top-level channel message; string = thread reply
  content: text("content").notNull(),
  isAi: boolean("is_ai").notNull().default(false),
  aiModel: text("ai_model"),
  pinned: boolean("pinned").notNull().default(false),
  editedAt: timestamp("edited_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const messageReactions = pgTable(
  "message_reactions",
  {
    id: text("id").primaryKey(),
    messageId: text("message_id")
      .notNull()
      .references(() => messages.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    emoji: text("emoji").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("message_reactions_unique_idx").on(
      table.messageId,
      table.userId,
      table.emoji
    ),
  ]
);

export const channelTasks = pgTable("channel_tasks", {
  id: text("id").primaryKey(),
  channelId: text("channel_id")
    .notNull()
    .references(() => channels.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  assigneeName: text("assignee_name").notNull().default("Unassigned"),
  priority: text("priority").notNull().default("medium"), // 'high' | 'medium' | 'low'
  status: text("status").notNull().default("todo"), // 'todo' | 'done'
  sourceMessageId: text("source_message_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const typingEvents = pgTable(
  "typing_events",
  {
    channelId: text("channel_id")
      .notNull()
      .references(() => channels.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    userName: text("user_name").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.channelId, table.userId] })]
);
