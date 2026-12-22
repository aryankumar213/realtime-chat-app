export interface ChatHistoryTurn {
  authorName: string;
  isAi: boolean;
  content: string;
}

export interface ExtractedTask {
  title: string;
  assigneeName: string;
  priority: "high" | "medium" | "low";
}

export function hasAiMention(text: string): boolean {
  return /(^|\s)@(relayai|relay|ai)\b/i.test(text);
}

export function stripAiMention(text: string): string {
  return text.replace(/@(relayai|relay|ai)\b/gi, "").trim();
}

export function getActiveAiProvider(): "gemini" | "openai" | "builtin" {
  if (process.env.GEMINI_API_KEY?.trim()) return "gemini";
  if (process.env.OPENAI_API_KEY?.trim()) return "openai";
  return "builtin";
}

function buildSystemPrompt(channelName: string, history: ChatHistoryTurn[]): string {
  const transcript = history
    .slice(-14)
    .map((m) => `${m.authorName}${m.isAi ? " [AI]" : ""}: ${m.content}`)
    .join("\n");

  return [
    `You are Relay AI, a concise, sharp senior software engineering copilot inside the #${channelName} channel.`,
    "Format responses cleanly using Markdown and fenced code blocks when sharing code.",
    "Keep answers practical, structured, and directly grounded in the channel context below.",
    "",
    "--- RECENT CHANNEL CONTEXT ---",
    transcript || "(No prior messages yet.)",
  ].join("\n");
}

function generateBuiltinFallbackReply(
  prompt: string,
  channelName: string,
  history: ChatHistoryTurn[]
): string {
  const clean = stripAiMention(prompt).toLowerCase();

  if (
    clean.includes("summarize") ||
    clean.includes("summary") ||
    clean.includes("catch") ||
    clean.includes("tldr")
  ) {
    const recent = history.filter((m) => !m.isAi).slice(-5);
    if (recent.length === 0) {
      return `**#${channelName} Summary:** No human messages yet—drop your first update and I'll summarize key decisions and tasks automatically.`;
    }
    const bullets = recent
      .map(
        (m) =>
          `- **${m.authorName}:** ${m.content.slice(0, 140)}${m.content.length > 140 ? "..." : ""}`
      )
      .join("\n");
    return `Here is your live **#${channelName}** summary:\n${bullets}\n\n*Tip: Click **Extract Tasks** in the header to turn blockers into tracked action items.*`;
  }

  if (
    clean.includes("sse") ||
    clean.includes("stream") ||
    clean.includes("realtime") ||
    clean.includes("websocket")
  ) {
    return [
      `In **Relay AI**, real-time updates work natively on serverless platforms (like Vercel) using **Server-Sent Events (SSE)** backed by PostgreSQL:`,
      "```ts\nconst stream = new ReadableStream({\n  async start(controller) {\n    // Push new messages, reactions & typing TTLs\n    controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\\n\\n`));\n  }\n});\n```",
      "- **Why SSE here?** Zero persistent WebSocket server needed, automatic browser reconnection via `EventSource`, and sub-second sync across open tabs.",
    ].join("\n");
  }

  if (
    clean.includes("sql") ||
    clean.includes("schema") ||
    clean.includes("postgres") ||
    clean.includes("drizzle") ||
    clean.includes("database")
  ) {
    return [
      `Recommended PostgreSQL indexing for high-throughput chat in **#${channelName}**:`,
      "```sql\nCREATE INDEX IF NOT EXISTS messages_channel_created_idx\n  ON messages (channel_id, created_at DESC);\n```",
      "- Use **composite indexes** on `(channel_id, created_at DESC)` for fast cursor pagination.\n- Keep `typing_events` ephemeral with short `expires_at` TTLs.",
    ].join("\n");
  }

  if (clean.includes("debug") || clean.includes("bug") || clean.includes("error")) {
    return [
      `Quick debugging checklist for **#${channelName}**:`,
      "1. Verify the API route validates inputs with **Zod** before touching PostgreSQL.",
      "2. Check `DATABASE_URL` pooler settings (`prepare: false` for PgBouncer/Neon).",
      "3. Inspect network SSE payloads in DevTools → Network → `EventStream`.",
    ].join("\n");
  }

  const lastHuman = [...history].reverse().find((m) => !m.isAi);
  return [
    `Analyzed your request in **#${channelName}**${lastHuman ? ` (with recent context from **${lastHuman.authorName}**)` : ""}:`,
    `- **Actionable Takeaway:** ${stripAiMention(prompt) || "Ready to assist with architecture, debugging, or summaries."}`,
    "- **Next Step:** Mention `@RelayAI` with a specific code snippet, ask me to `summarize`, or open the **Tasks** tab to track extracted action items.",
  ].join("\n");
}

export async function* streamAiResponse(params: {
  prompt: string;
  channelName: string;
  history: ChatHistoryTurn[];
}): AsyncGenerator<{ token: string; model: string }> {
  const systemPrompt = buildSystemPrompt(params.channelName, params.history);
  const userPrompt = stripAiMention(params.prompt) || params.prompt;

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${encodeURIComponent(geminiKey)}`;

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig: { temperature: 0.4, maxOutputTokens: 700 },
      }),
    });

    if (res.ok && res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const raw = line.slice(5).trim();
          if (!raw || raw === "[DONE]") continue;
          try {
            const parsed = JSON.parse(raw) as {
              candidates?: Array<{
                content?: { parts?: Array<{ text?: string }> };
              }>;
            };
            const text =
              parsed.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
            if (text) yield { token: text, model };
          } catch {
            // ignore partial JSON frames
          }
        }
      }
      return;
    }
  }

  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (openaiKey) {
    const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${openaiKey}`,
      },
      body: JSON.stringify({
        model,
        stream: true,
        temperature: 0.4,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (res.ok && res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const raw = line.slice(5).trim();
          if (!raw || raw === "[DONE]") continue;
          try {
            const parsed = JSON.parse(raw) as {
              choices?: Array<{ delta?: { content?: string } }>;
            };
            const text = parsed.choices?.[0]?.delta?.content ?? "";
            if (text) yield { token: text, model };
          } catch {
            // ignore partial frames
          }
        }
      }
      return;
    }
  }

  // Built-in context-aware streaming AI fallback (zero-config demo reliability)
  const full = generateBuiltinFallbackReply(
    params.prompt,
    params.channelName,
    params.history
  );
  const chunks = full.match(/\S+\s*/g) ?? [full];
  for (const chunk of chunks) {
    yield { token: chunk, model: "relay-copilot" };
    await new Promise((r) => setTimeout(r, 18));
  }
}

export function extractActionItemsHeuristic(
  history: Array<{ id: string; authorName: string; isAi: boolean; content: string }>
): Array<ExtractedTask & { sourceMessageId: string }> {
  const actionPattern =
    /\b(need to|todo|fix|verify|check|deploy|wire up|finalize|update|review|ship|test|add)\b/i;
  const results: Array<ExtractedTask & { sourceMessageId: string }> = [];

  for (const msg of history) {
    if (msg.isAi) continue;
    const sentences = msg.content
      .split(/[.!\n]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 12 && s.length <= 160);

    for (const s of sentences) {
      if (actionPattern.test(s) && !s.endsWith("?")) {
        const cleaned = s.replace(/^[-*]\s*/, "").replace(/`/g, "");
        results.push({
          title: cleaned.charAt(0).toUpperCase() + cleaned.slice(1),
          assigneeName: msg.authorName,
          priority: /\b(blocker|urgent|before|critical|5 pm|today)\b/i.test(s)
            ? "high"
            : "medium",
          sourceMessageId: msg.id,
        });
      }
    }
  }

  return results.slice(0, 5);
}

export function buildSmartRepliesHeuristic(
  lastMessage: ChatHistoryTurn | undefined
): string[] {
  if (!lastMessage) {
    return [
      "Shipping update looks solid!",
      "@RelayAI summarize today's progress",
      "Let's review this in #engineering",
    ];
  }
  const text = lastMessage.content.toLowerCase();
  if (text.includes("?") || text.includes("verify") || text.includes("check")) {
    return [
      "Checked and verified—looks good to ship!",
      "I'll test this right now and update the thread.",
      "@RelayAI extract action items from this",
    ];
  }
  if (text.includes("```") || text.includes("sql") || text.includes("api")) {
    return [
      "Clean implementation! Added a quick reaction.",
      "@RelayAI review this snippet for edge cases",
      "Let's add a unit test for this path.",
    ];
  }
  return [
    "Makes sense—on it now!",
    "@RelayAI summarize key decisions so far",
    "Drop a thread reply if anything blocks you.",
  ];
}
