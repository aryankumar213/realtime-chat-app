import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { channels, users } from "@/db/schema";
import { getSession } from "@/lib/auth";
import {
  createDmChannelKey,
  getUsersRoster,
  getVisibleChannels,
} from "@/lib/chat";

export async function GET() {
  try {
    const session = await getSession();
    const [visibleChannels, roster] = await Promise.all([
      getVisibleChannels(session?.userId),
      getUsersRoster(),
    ]);

    return NextResponse.json({ channels: visibleChannels, users: roster });
  } catch (error) {
    console.error("GET /api/channels error:", error);
    return NextResponse.json(
      { error: "Failed to load channels." },
      { status: 500 }
    );
  }
}

const createChannelSchema = z.union([
  z.object({
    mode: z.literal("dm"),
    targetUserId: z.string().min(1),
  }),
  z.object({
    mode: z.literal("public").optional(),
    name: z.string().min(2).max(40),
    description: z.string().max(200).optional(),
  }),
]);

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Sign in required." }, { status: 401 });
    }

    const body = await req.json();
    const parsed = createChannelSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid channel payload." },
        { status: 400 }
      );
    }

    const db = await getDb();

    if ("targetUserId" in parsed.data) {
      if (parsed.data.targetUserId === "usr-relay-ai") {
        const aiRows = await db
          .select()
          .from(channels)
          .where(eq(channels.id, "ch-relay-ai"));
        if (aiRows[0]) return NextResponse.json({ channel: aiRows[0] });
      }

      const targetRows = await db
        .select()
        .from(users)
        .where(eq(users.id, parsed.data.targetUserId));
      const targetUser = targetRows[0];
      if (!targetUser) {
        return NextResponse.json({ error: "User not found." }, { status: 404 });
      }

      const dmKey = createDmChannelKey(session.userId, targetUser.id);
      const existing = await db
        .select()
        .from(channels)
        .where(eq(channels.dmKey, dmKey));
      if (existing[0]) {
        return NextResponse.json({ channel: existing[0] });
      }

      const id = `ch-dm-${crypto.randomUUID().slice(0, 8)}`;
      const name =
        session.userId === targetUser.id
          ? `${session.name} (Notes)`
          : `${session.name.split(" ")[0]} ↔ ${targetUser.name.split(" ")[0]}`;

      const inserted = await db
        .insert(channels)
        .values({
          id,
          slug: id,
          name,
          description: `Direct message between ${session.name} and ${targetUser.name}`,
          type: "dm",
          dmKey,
          createdBy: session.userId,
        })
        .returning();

      return NextResponse.json({ channel: inserted[0] }, { status: 201 });
    }

    const slug = parsed.data.name
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/(^-|-$)/g, "");
    if (!slug) {
      return NextResponse.json(
        { error: "Channel name must contain letters or numbers." },
        { status: 400 }
      );
    }

    const existing = await db
      .select()
      .from(channels)
      .where(eq(channels.slug, slug));
    if (existing[0]) {
      return NextResponse.json(
        { error: `Channel #${slug} already exists.` },
        { status: 409 }
      );
    }

    const id = `ch-${slug}-${crypto.randomUUID().slice(0, 4)}`;
    const inserted = await db
      .insert(channels)
      .values({
        id,
        slug,
        name: slug,
        description:
          parsed.data.description?.trim() ||
          `Discussion & @RelayAI collaboration in #${slug}.`,
        type: "public",
        createdBy: session.userId,
      })
      .returning();

    return NextResponse.json({ channel: inserted[0] }, { status: 201 });
  } catch (error) {
    console.error("POST /api/channels error:", error);
    return NextResponse.json(
      { error: "Failed to create channel." },
      { status: 500 }
    );
  }
}
