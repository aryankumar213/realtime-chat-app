import { describe, expect, it } from "vitest";
import {
  buildSmartRepliesHeuristic,
  extractActionItemsHeuristic,
  hasAiMention,
  stripAiMention,
} from "../ai";
import { createDmChannelKey } from "../chat";

describe("Relay AI mention & prompt helpers", () => {
  it("detects @RelayAI, @relay, and @ai mentions case-insensitively", () => {
    expect(hasAiMention("@RelayAI summarize this thread")).toBe(true);
    expect(hasAiMention("hey @ai check this bug")).toBe(true);
    expect(hasAiMention("email me at alex@relay.ai")).toBe(false);
    expect(hasAiMention("plain team message")).toBe(false);
  });

  it("strips @RelayAI tags cleanly", () => {
    expect(stripAiMention("@RelayAI explain SSE streaming")).toBe(
      "explain SSE streaming"
    );
  });
});

describe("Relay AI action-item extraction & smart replies", () => {
  it("extracts high and medium priority action items from chat history", () => {
    const tasks = extractActionItemsHeuristic([
      {
        id: "m1",
        authorName: "Alex Chen",
        isAi: false,
        content: "We need to finalize rate-limiting before 5 PM today.",
      },
      {
        id: "m2",
        authorName: "Relay AI",
        isAi: true,
        content: "AI message should be ignored for extraction.",
      },
      {
        id: "m3",
        authorName: "Maya Patel",
        isAi: false,
        content: "Please verify mobile thread contrast.",
      },
    ]);

    expect(tasks).toHaveLength(2);
    expect(tasks[0].assigneeName).toBe("Alex Chen");
    expect(tasks[0].priority).toBe("high");
    expect(tasks[1].assigneeName).toBe("Maya Patel");
    expect(tasks[1].priority).toBe("medium");
  });

  it("returns 3 contextual smart replies", () => {
    const replies = buildSmartRepliesHeuristic({
      authorName: "Alex Chen",
      isAi: false,
      content: "```ts\nconst x = 1;\n```",
    });
    expect(replies).toHaveLength(3);
  });
});

describe("DM channel key determinism", () => {
  it("produces identical DM key regardless of user order", () => {
    expect(createDmChannelKey("usr-maya", "usr-alex")).toBe(
      createDmChannelKey("usr-alex", "usr-maya")
    );
  });
});
