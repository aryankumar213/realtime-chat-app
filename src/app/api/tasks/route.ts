import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { channelTasks } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { getChannelTasks } from "@/lib/chat";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const channelId = searchParams.get("channelId");
  if (!channelId) {
    return NextResponse.json({ error: "channelId required." }, { status: 400 });
  }
  const tasks = await getChannelTasks(channelId);
  return NextResponse.json({ tasks });
}

const createTaskSchema = z.object({
  channelId: z.string().min(1),
  title: z.string().min(2).max(200),
  priority: z.enum(["high", "medium", "low"]).default("medium"),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const body = await req.json();
  const parsed = createTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid task." }, { status: 400 });
  }

  const db = await getDb();
  const id = `task-${crypto.randomUUID().slice(0, 8)}`;
  await db.insert(channelTasks).values({
    id,
    channelId: parsed.data.channelId,
    title: parsed.data.title.trim(),
    assigneeName: session.name,
    priority: parsed.data.priority,
    status: "todo",
  });

  const tasks = await getChannelTasks(parsed.data.channelId);
  return NextResponse.json({ id, tasks }, { status: 201 });
}

const patchTaskSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["todo", "done"]),
});

export async function PATCH(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const body = await req.json();
  const parsed = patchTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid task update." }, { status: 400 });
  }

  const db = await getDb();
  await db
    .update(channelTasks)
    .set({ status: parsed.data.status })
    .where(eq(channelTasks.id, parsed.data.id));

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "id required." }, { status: 400 });
  }

  const db = await getDb();
  await db.delete(channelTasks).where(eq(channelTasks.id, id));
  return NextResponse.json({ ok: true });
}
