import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { messages } from "@/db/schema";
import { getSession } from "@/lib/auth";

const patchSchema = z.object({
  content: z.string().min(1).max(4000).optional(),
  pinned: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Sign in required." }, { status: 401 });
    }

    const { id } = await context.params;
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update." }, { status: 400 });
    }

    const db = await getDb();
    const rows = await db.select().from(messages).where(eq(messages.id, id));
    const existing = rows[0];
    if (!existing) {
      return NextResponse.json({ error: "Message not found." }, { status: 404 });
    }

    if (
      parsed.data.content !== undefined &&
      existing.userId !== session.userId &&
      session.role !== "admin"
    ) {
      return NextResponse.json(
        { error: "You can only edit your own messages." },
        { status: 403 }
      );
    }

    const updates: Partial<typeof messages.$inferInsert> = {};
    if (parsed.data.content !== undefined) {
      updates.content = parsed.data.content.trim();
      updates.editedAt = new Date();
    }
    if (parsed.data.pinned !== undefined) {
      updates.pinned = parsed.data.pinned;
    }

    await db.update(messages).set(updates).where(eq(messages.id, id));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("PATCH /api/messages/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update message." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Sign in required." }, { status: 401 });
    }

    const { id } = await context.params;
    const db = await getDb();
    const rows = await db.select().from(messages).where(eq(messages.id, id));
    const existing = rows[0];
    if (!existing) {
      return NextResponse.json({ error: "Message not found." }, { status: 404 });
    }

    if (existing.userId !== session.userId && session.role !== "admin") {
      return NextResponse.json(
        { error: "You can only delete your own messages." },
        { status: 403 }
      );
    }

    await db.delete(messages).where(eq(messages.id, id));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/messages/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete message." },
      { status: 500 }
    );
  }
}
