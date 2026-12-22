import { NextResponse } from "next/server";
import { getDb, isPostgresUrlConfigured } from "@/db";
import { getActiveAiProvider } from "@/lib/ai";

export async function GET() {
  try {
    await getDb();
    return NextResponse.json({
      ok: true,
      app: "Relay AI",
      database: isPostgresUrlConfigured() ? "postgresql" : "pglite-embedded",
      aiProvider: getActiveAiProvider(),
      realtime: "sse",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Health check error:", error);
    return NextResponse.json(
      { ok: false, error: "Database initialization failed" },
      { status: 500 }
    );
  }
}
