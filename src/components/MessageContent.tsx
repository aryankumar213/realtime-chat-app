"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

function renderInlineFormatting(text: string) {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`|@[A-Za-z0-9_-]+)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith("**") && tok.endsWith("**") && tok.length > 4) {
      return (
        <strong key={i} className="font-semibold text-white">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith("`") && tok.endsWith("`") && tok.length > 2) {
      return (
        <code
          key={i}
          className="rounded bg-[#1b1e2e] px-1.5 py-0.5 font-mono text-[12px] text-cyan-300"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    if (tok.startsWith("@") && tok.length > 1) {
      const isAiTag = /^@(relayai|relay|ai)$/i.test(tok);
      return (
        <span
          key={i}
          className={`rounded px-1 py-0.5 font-medium ${
            isAiTag
              ? "bg-purple-500/20 text-purple-300"
              : "bg-indigo-500/20 text-indigo-300"
          }`}
        >
          {tok}
        </span>
      );
    }
    return <span key={i}>{tok}</span>;
  });
}

function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="my-2 overflow-hidden rounded-lg border border-white/10 bg-[#07080d]">
      <div className="flex items-center justify-between border-b border-white/10 bg-[#0d0f18] px-3 py-1.5">
        <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
          {lang || "code"}
        </span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-[11px] text-zinc-400 transition-colors hover:bg-white/10 hover:text-white"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-400" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              Copy
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 font-mono text-[12px] leading-relaxed text-zinc-200">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function MessageContent({ content }: { content: string }) {
  const parts = content.split(/(```[a-zA-Z0-9_-]*\n[\s\S]*?```)/g);

  return (
    <div className="space-y-1.5 text-[14px] leading-relaxed text-zinc-200">
      {parts.map((part, idx) => {
        if (part.startsWith("```") && part.endsWith("```")) {
          const firstNewline = part.indexOf("\n");
          const lang =
            firstNewline !== -1 ? part.slice(3, firstNewline).trim() : "";
          const code =
            firstNewline !== -1
              ? part.slice(firstNewline + 1, -3).trimEnd()
              : part.slice(3, -3);
          return <CodeBlock key={idx} lang={lang} code={code} />;
        }

        const lines = part.split("\n");
        return (
          <div key={idx} className="space-y-1">
            {lines.map((line, lineIdx) => {
              if (!line.trim()) return null;
              if (/^[-*]\s+/.test(line)) {
                return (
                  <div key={lineIdx} className="flex items-start gap-2 pl-1">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-400" />
                    <span>{renderInlineFormatting(line.replace(/^[-*]\s+/, ""))}</span>
                  </div>
                );
              }
              return <p key={lineIdx}>{renderInlineFormatting(line)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
}
