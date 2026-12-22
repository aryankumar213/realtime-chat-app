"use client";

import { useEffect, useState } from "react";
import { Hash, MessageSquare, Search, Sparkles, X } from "lucide-react";
import type { ChannelDTO } from "@/lib/chat";

interface SearchHit {
  id: string;
  channelId: string;
  channelName: string;
  authorName: string;
  content: string;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  channels: ChannelDTO[];
  onSelectChannel: (channelId: string) => void;
  onTriggerAiSummary: () => void;
}

export function CommandPalette({
  open,
  onClose,
  channels,
  onSelectChannel,
  onTriggerAiSummary,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setHits([]);
      return;
    }
    if (!query.trim()) {
      setHits([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(query.trim())}`
        );
        if (res.ok) {
          const data = await res.json();
          setHits(data.results ?? []);
        }
      } catch {
        // ignore search errors
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [open, query]);

  if (!open) return null;

  const matchingChannels = channels.filter((c) =>
    c.name.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 p-4 pt-20 backdrop-blur-sm">
      <div className="w-full max-w-xl overflow-hidden rounded-xl border border-white/15 bg-[#11131d] shadow-2xl">
        <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
          <Search className="h-4 w-4 text-zinc-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to channel, search messages, or run AI..."
            className="flex-1 bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none"
          />
          <button
            onClick={onClose}
            className="rounded p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-3 space-y-4">
          {/* Quick AI Action */}
          <div>
            <p className="mb-1.5 px-2 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
              AI COMMANDS
            </p>
            <button
              onClick={() => {
                onTriggerAiSummary();
                onClose();
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-purple-200 hover:bg-purple-500/15"
            >
              <Sparkles className="h-4 w-4 text-purple-400" />
              Summarize current channel & extract action items
            </button>
          </div>

          {/* Channels */}
          {matchingChannels.length > 0 && (
            <div>
              <p className="mb-1.5 px-2 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                CHANNELS
              </p>
              <div className="space-y-1">
                {matchingChannels.map((ch) => (
                  <button
                    key={ch.id}
                    onClick={() => {
                      onSelectChannel(ch.id);
                      onClose();
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-zinc-200 hover:bg-white/10"
                  >
                    <span className="flex items-center gap-2">
                      {ch.type === "ai" ? (
                        <Sparkles className="h-4 w-4 text-purple-400" />
                      ) : (
                        <Hash className="h-4 w-4 text-zinc-400" />
                      )}
                      {ch.name}
                    </span>
                    <span className="text-xs text-zinc-500">
                      {ch.type.toUpperCase()}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Message Search Hits */}
          {hits.length > 0 && (
            <div>
              <p className="mb-1.5 px-2 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                MESSAGES
              </p>
              <div className="space-y-1">
                {hits.map((hit) => (
                  <button
                    key={hit.id}
                    onClick={() => {
                      onSelectChannel(hit.channelId);
                      onClose();
                    }}
                    className="flex w-full flex-col gap-0.5 rounded-lg px-3 py-2 text-left hover:bg-white/10"
                  >
                    <div className="flex items-center gap-2 text-xs text-zinc-400">
                      <MessageSquare className="h-3 w-3 text-indigo-400" />
                      <span className="font-medium text-white">
                        {hit.authorName}
                      </span>
                      <span>in #{hit.channelName}</span>
                    </div>
                    <p className="line-clamp-1 text-xs text-zinc-400">
                      {hit.content}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
