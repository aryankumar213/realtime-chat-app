import { NextResponse } from "next/server";
import { searchWorkspaceMessages } from "@/lib/chat";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q") ?? "";
  if (!q.trim()) {
    return NextResponse.json({ results: [] });
  }
  const results = await searchWorkspaceMessages(q);
  return NextResponse.json({ results });
}
