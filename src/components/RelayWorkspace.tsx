"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bot,
  CheckCircle2,
  CheckSquare,
  Circle,
  Code2,
  Hash,
  ListChecks,
  LogOut,
  Menu,
  MessageSquare,
  Pin,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import type { SessionPayload } from "@/lib/auth";
import type {
  ChannelDTO,
  MessageDTO,
  TaskDTO,
  UserSummaryDTO,
} from "@/lib/chat";
import { CommandPalette } from "./CommandPalette";
import { MessageContent } from "./MessageContent";

const QUICK_EMOJIS = ["🚀", "🔥", "⚡", "👀", "✅"];

interface RelayWorkspaceProps {
  initialUser: SessionPayload | null;
  initialChannels: ChannelDTO[];
  initialUsers: UserSummaryDTO[];
  initialMessages: MessageDTO[];
  initialTasks: TaskDTO[];
  aiProvider: string;
}

function formatTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function RelayWorkspace({
  initialUser,
  initialChannels,
  initialUsers,
  initialMessages,
  initialTasks,
  aiProvider,
}: RelayWorkspaceProps) {
  const [user, setUser] = useState<SessionPayload | null>(initialUser);
  const [channels, setChannels] = useState<ChannelDTO[]>(initialChannels);
  const [users, setUsers] = useState<UserSummaryDTO[]>(initialUsers);
  const [activeChannelId, setActiveChannelId] = useState<string>(
    initialChannels[0]?.id ?? "ch-general"
  );
  const [messages, setMessages] = useState<MessageDTO[]>(initialMessages);
  const [tasks, setTasks] = useState<TaskDTO[]>(initialTasks);
  const [typers, setTypers] = useState<
    Array<{ userId: string; userName: string }>
  >([]);
  const [sseLive, setSseLive] = useState(false);

  // Composer & Smart Replies
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [smartReplies, setSmartReplies] = useState<string[]>([]);
  const [streamingAi, setStreamingAi] = useState<{
    parentId: string | null;
    content: string;
    model: string;
  } | null>(null);

  // Right Panel: 'copilot' | 'tasks' | 'thread' | null
  const [rightTab, setRightTab] = useState<
    "copilot" | "tasks" | "thread" | null
  >("copilot");
  const [threadParent, setThreadParent] = useState<MessageDTO | null>(null);
  const [threadMessages, setThreadMessages] = useState<MessageDTO[]>([]);
  const [threadDraft, setThreadDraft] = useState("");

  // AI Summary & Tasks
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [summarizing, setSummarizing] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState("");

  // UI Overlays
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [creatingChannel, setCreatingChannel] = useState(false);
  const [newChannelName, setNewChannelName] = useState("");

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const typingCooldownRef = useRef<number>(0);

  const activeChannel = useMemo(
    () => channels.find((c) => c.id === activeChannelId) ?? channels[0],
    [activeChannelId, channels]
  );

  // Auto-sign-in Demo User (Alex Chen) on first visit so recruiters can chat immediately
  useEffect(() => {
    if (user) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ demoUserId: "usr-alex" }),
        });
        if (res.ok && !cancelled) {
          const data = await res.json();
          setUser(data.user);
        }
      } catch {
        // ignore
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Global Cmd+K / Ctrl+K shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Load smart replies when channel changes or new message arrives
  const refreshSmartReplies = useCallback(async (chId: string) => {
    try {
      const res = await fetch("/api/ai/smart-replies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channelId: chId }),
      });
      if (res.ok) {
        const data = await res.json();
        setSmartReplies(data.replies ?? []);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void refreshSmartReplies(activeChannelId);
  }, [activeChannelId, refreshSmartReplies]);

  // Real-Time SSE Stream per active channel + optional open thread
  useEffect(() => {
    const threadParam = threadParent
      ? `&parentId=${encodeURIComponent(threadParent.id)}`
      : "";
    const es = new EventSource(
      `/api/realtime/stream?channelId=${encodeURIComponent(activeChannelId)}${threadParam}`
    );

    es.onopen = () => setSseLive(true);
    es.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data) as {
          messages: MessageDTO[];
          threadMessages: MessageDTO[];
          typers: Array<{ userId: string; userName: string }>;
          tasks: TaskDTO[];
          users: UserSummaryDTO[];
        };
        setMessages(payload.messages ?? []);
        if (threadParent) {
          setThreadMessages(payload.threadMessages ?? []);
        }
        setTypers(payload.typers ?? []);
        setTasks(payload.tasks ?? []);
        if (Array.isArray(payload.users)) {
          setUsers(payload.users);
        }
      } catch {
        // ignore parse error
      }
    };
    es.onerror = () => setSseLive(false);

    return () => es.close();
  }, [activeChannelId, threadParent]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, streamingAi?.content]);

  async function switchDemoUser(
    demoUserId: "usr-alex" | "usr-maya" | "usr-jordan"
  ) {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ demoUserId }),
    });
    if (res.ok) {
      const data = await res.json();
      setUser(data.user);
      const chRes = await fetch("/api/channels", { cache: "no-store" });
      if (chRes.ok) {
        const chData = await chRes.json();
        setChannels(chData.channels ?? []);
        setUsers(chData.users ?? []);
      }
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
  }

  function emitTypingHeartbeat() {
    const now = Date.now();
    if (now - typingCooldownRef.current < 2200) return;
    typingCooldownRef.current = now;
    void fetch("/api/realtime/typing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ channelId: activeChannelId }),
    });
  }

  async function triggerAiStream(
    prompt: string,
    parentId: string | null = null
  ) {
    setStreamingAi({ parentId, content: "", model: "relay-copilot" });
    try {
      const res = await fetch("/api/ai/respond", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channelId: activeChannelId,
          parentId,
          prompt,
        }),
      });
      if (!res.ok || !res.body) {
        setStreamingAi(null);
        return;
      }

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
          if (!raw) continue;
          try {
            const parsed = JSON.parse(raw) as {
              type: string;
              token?: string;
              model?: string;
            };
            if (parsed.type === "token" && parsed.token) {
              setStreamingAi((prev) =>
                prev
                  ? {
                      ...prev,
                      model: parsed.model ?? prev.model,
                      content: prev.content + parsed.token,
                    }
                  : null
              );
            } else if (parsed.type === "done") {
              setStreamingAi(null);
            }
          } catch {
            // ignore partial frame
          }
        }
      }
    } finally {
      setStreamingAi(null);
    }
  }

  async function handleSendMessage(
    customContent?: string,
    parentId: string | null = null
  ) {
    const raw = customContent ?? (parentId ? threadDraft : draft);
    const content = raw.trim();
    if (!content || sending) return;

    if (parentId) setThreadDraft("");
    else setDraft("");

    setSending(true);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channelId: activeChannelId,
          parentId,
          content,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { shouldTriggerAi?: boolean };
        void refreshSmartReplies(activeChannelId);
        if (data.shouldTriggerAi) {
          void triggerAiStream(content, parentId);
        }
      }
    } finally {
      setSending(false);
    }
  }

  async function handleSummarizeChannel(extractTasks: boolean) {
    setSummarizing(true);
    setRightTab(extractTasks ? "tasks" : "copilot");
    try {
      const res = await fetch("/api/ai/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channelId: activeChannelId,
          extractTasks,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setAiSummary(data.summary ?? null);
        if (Array.isArray(data.tasks)) setTasks(data.tasks);
      }
    } finally {
      setSummarizing(false);
    }
  }

  async function handleToggleReaction(messageId: string, emoji: string) {
    await fetch(`/api/messages/${messageId}/reactions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emoji }),
    });
  }

  async function handleDeleteMessage(messageId: string) {
    await fetch(`/api/messages/${messageId}`, { method: "DELETE" });
    setMessages((prev) => prev.filter((m) => m.id !== messageId));
  }

  async function handlePinMessage(messageId: string, pinned: boolean) {
    await fetch(`/api/messages/${messageId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pinned: !pinned }),
    });
  }

  async function handleCreateChannel(e: React.FormEvent) {
    e.preventDefault();
    if (!newChannelName.trim()) return;
    const res = await fetch("/api/channels", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newChannelName.trim() }),
    });
    if (res.ok) {
      const data = await res.json();
      setChannels((prev) => [...prev, data.channel]);
      setActiveChannelId(data.channel.id);
      setNewChannelName("");
      setCreatingChannel(false);
    }
  }

  async function handleOpenDm(targetUserId: string) {
    const res = await fetch("/api/channels", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "dm", targetUserId }),
    });
    if (res.ok) {
      const data = await res.json();
      setChannels((prev) =>
        prev.some((c) => c.id === data.channel.id)
          ? prev
          : [...prev, data.channel]
      );
      setActiveChannelId(data.channel.id);
      setMobileNavOpen(false);
    }
  }

  async function handleAddTask(e: React.FormEvent) {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        channelId: activeChannelId,
        title: newTaskTitle.trim(),
        priority: "medium",
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setTasks(data.tasks ?? []);
      setNewTaskTitle("");
    }
  }

  async function handleToggleTask(task: TaskDTO) {
    const nextStatus = task.status === "done" ? "todo" : "done";
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t))
    );
    await fetch("/api/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: task.id, status: nextStatus }),
    });
  }

  const publicChannels = channels.filter((c) => c.type === "public");
  const dmChannels = channels.filter((c) => c.type === "dm");
  const aiChannel = channels.find((c) => c.type === "ai");
  const visibleTypers = typers.filter((t) => t.userId !== user?.userId);

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#090a0f] text-zinc-100">
      {/* LEFT WORKSPACE SIDEBAR */}
      <aside
        className={`${
          mobileNavOpen ? "fixed inset-y-0 left-0 z-40 flex" : "hidden"
        } w-72 shrink-0 flex-col border-r border-white/10 bg-[#0d0f17] md:flex`}
      >
        {/* Brand Header */}
        <div className="flex h-14 items-center justify-between border-b border-white/10 px-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 font-mono text-xs font-bold text-white shadow-lg shadow-indigo-500/20">
              R//
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-white">
                Relay AI
              </h1>
              <p className="flex items-center gap-1.5 font-mono text-[10px] text-zinc-400">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    sseLive ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
                  }`}
                />
                {sseLive ? "LIVE SSE SYNC" : "CONNECTING..."}
              </p>
            </div>
          </div>
          <button
            onClick={() => setMobileNavOpen(false)}
            className="rounded p-1 text-zinc-400 hover:bg-white/10 md:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Cmd+K Search Button */}
        <div className="p-3">
          <button
            onClick={() => setPaletteOpen(true)}
            className="flex w-full items-center justify-between rounded-lg border border-white/10 bg-[#141724] px-3 py-2 text-xs text-zinc-400 transition-colors hover:border-indigo-500/50 hover:text-zinc-200"
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5" />
              Search or jump...
            </span>
            <kbd className="rounded border border-white/10 bg-[#0d0f17] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
              ⌘K
            </kbd>
          </button>
        </div>

        {/* Scrollable Nav Lists */}
        <div className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
          {/* AI Assistant Room */}
          {aiChannel && (
            <div>
              <p className="mb-1.5 px-2 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                AI ASSISTANT
              </p>
              <button
                onClick={() => {
                  setActiveChannelId(aiChannel.id);
                  setThreadParent(null);
                  setMobileNavOpen(false);
                }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${
                  activeChannelId === aiChannel.id
                    ? "bg-purple-500/20 font-medium text-purple-200"
                    : "text-zinc-300 hover:bg-white/5"
                }`}
              >
                <Sparkles className="h-4 w-4 text-purple-400" />
                <span>{aiChannel.name}</span>
                <span className="ml-auto rounded bg-purple-500/20 px-1.5 py-0.5 font-mono text-[9px] uppercase text-purple-300">
                  {aiProvider}
                </span>
              </button>
            </div>
          )}

          {/* Channels */}
          <div>
            <div className="mb-1.5 flex items-center justify-between px-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                CHANNELS
              </span>
              <button
                onClick={() => setCreatingChannel((v) => !v)}
                title="Create channel"
                className="rounded p-0.5 text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            {creatingChannel && (
              <form onSubmit={handleCreateChannel} className="mb-2 flex gap-1">
                <input
                  autoFocus
                  value={newChannelName}
                  onChange={(e) => setNewChannelName(e.target.value)}
                  placeholder="new-channel"
                  className="w-full rounded border border-white/15 bg-[#090a0f] px-2.5 py-1 text-xs text-white focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded bg-indigo-500 px-2.5 py-1 text-xs font-medium text-white"
                >
                  Add
                </button>
              </form>
            )}

            <div className="space-y-0.5">
              {publicChannels.map((ch) => (
                <button
                  key={ch.id}
                  onClick={() => {
                    setActiveChannelId(ch.id);
                    setThreadParent(null);
                    setMobileNavOpen(false);
                  }}
                  className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors ${
                    activeChannelId === ch.id
                      ? "bg-indigo-500/20 font-medium text-white"
                      : "text-zinc-400 hover:bg-white/5 hover:text-zinc-200"
                  }`}
                >
                  <Hash className="h-4 w-4 shrink-0 text-zinc-500" />
                  <span className="truncate">{ch.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Direct Messages */}
          {dmChannels.length > 0 && (
            <div>
              <p className="mb-1.5 px-2 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                DIRECT MESSAGES
              </p>
              <div className="space-y-0.5">
                {dmChannels.map((dm) => (
                  <button
                    key={dm.id}
                    onClick={() => {
                      setActiveChannelId(dm.id);
                      setThreadParent(null);
                      setMobileNavOpen(false);
                    }}
                    className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors ${
                      activeChannelId === dm.id
                        ? "bg-indigo-500/20 font-medium text-white"
                        : "text-zinc-400 hover:bg-white/5 hover:text-zinc-200"
                    }`}
                  >
                    <MessageSquare className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                    <span className="truncate">{dm.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Team Presence Roster */}
          <div>
            <p className="mb-1.5 flex items-center gap-1.5 px-2 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
              <Users className="h-3 w-3" />
              TEAM (CLICK TO DM)
            </p>
            <div className="space-y-1">
              {users
                .filter((u) => u.role !== "ai")
                .map((member) => (
                  <button
                    key={member.id}
                    onClick={() => void handleOpenDm(member.id)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left transition-colors hover:bg-white/5"
                  >
                    <div className="relative">
                      <div
                        className="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold text-white"
                        style={{ backgroundColor: member.avatarColor }}
                      >
                        {member.name.charAt(0)}
                      </div>
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#0d0f17] ${
                          member.online ? "bg-emerald-400" : "bg-zinc-600"
                        }`}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-zinc-200">
                        {member.name}
                        {member.id === user?.userId ? " (you)" : ""}
                      </p>
                      <p className="truncate text-[10px] text-zinc-500">
                        {member.title}
                      </p>
                    </div>
                  </button>
                ))}
            </div>
          </div>
        </div>

        {/* Bottom Demo Account Switcher */}
        <div className="border-t border-white/10 bg-[#0a0c12] p-3">
          {user ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <div
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                    style={{ backgroundColor: user.avatarColor }}
                  >
                    {user.name.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-white">
                      {user.name}
                    </p>
                    <p className="truncate text-[10px] text-zinc-400">
                      {user.title}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => void handleLogout()}
                  title="Sign out"
                  className="rounded p-1.5 text-zinc-400 hover:bg-white/10 hover:text-rose-400"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="mt-2.5 flex items-center gap-1">
                <span className="font-mono text-[9px] uppercase text-zinc-500">
                  DEMO:
                </span>
                {[
                  { id: "usr-alex" as const, label: "Alex" },
                  { id: "usr-maya" as const, label: "Maya" },
                  { id: "usr-jordan" as const, label: "Jordan" },
                ].map((d) => (
                  <button
                    key={d.id}
                    onClick={() => void switchDemoUser(d.id)}
                    className={`rounded px-2 py-0.5 font-mono text-[10px] transition-colors ${
                      user.userId === d.id
                        ? "bg-indigo-500 text-white"
                        : "bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
                <Link
                  href="/login"
                  className="ml-auto font-mono text-[10px] text-indigo-400 hover:underline"
                >
                  Auth
                </Link>
              </div>
            </>
          ) : (
            <Link
              href="/login"
              className="block w-full rounded-lg bg-indigo-500 py-2 text-center text-xs font-semibold text-white hover:bg-indigo-400"
            >
              Sign in / Switch Demo
            </Link>
          )}
        </div>
      </aside>

      {/* CENTER REAL-TIME CHAT COLUMN */}
      <main className="flex min-w-0 flex-1 flex-col bg-[#090a0f]">
        {/* Top Channel Header */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[#0d0f17]/80 px-4 backdrop-blur-md">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              onClick={() => setMobileNavOpen(true)}
              className="rounded p-1.5 text-zinc-400 hover:bg-white/10 md:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            {activeChannel?.type === "ai" ? (
              <Sparkles className="h-4 w-4 shrink-0 text-purple-400" />
            ) : (
              <Hash className="h-4 w-4 shrink-0 text-zinc-400" />
            )}
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-white">
                {activeChannel?.name ?? "general"}
              </h2>
              <p className="hidden truncate text-[11px] text-zinc-400 sm:block">
                {activeChannel?.description}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              onClick={() => void handleSummarizeChannel(false)}
              disabled={summarizing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-purple-500/40 bg-purple-500/15 px-3 py-1.5 text-xs font-medium text-purple-200 transition-colors hover:bg-purple-500/25 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5 text-purple-400" />
              <span className="hidden sm:inline">
                {summarizing ? "Thinking..." : "AI Summarize"}
              </span>
            </button>

            <button
              onClick={() => void handleSummarizeChannel(true)}
              disabled={summarizing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-200 transition-colors hover:bg-emerald-500/20 disabled:opacity-50"
            >
              <ListChecks className="h-3.5 w-3.5 text-emerald-400" />
              <span className="hidden lg:inline">Extract Tasks</span>
            </button>

            <button
              onClick={() =>
                setRightTab((prev) => (prev === "tasks" ? null : "tasks"))
              }
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs ${
                rightTab === "tasks"
                  ? "border-indigo-500 bg-indigo-500/20 text-white"
                  : "border-white/10 text-zinc-400 hover:text-white"
              }`}
            >
              <CheckSquare className="h-3.5 w-3.5" />
              <span>{tasks.filter((t) => t.status === "todo").length}</span>
            </button>
          </div>
        </header>

        {/* Scrollable Message Stream */}
        <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
          <div className="mx-auto max-w-4xl space-y-4">
            {messages.map((msg) => {
              const isOwn = msg.userId === user?.userId;
              return (
                <article
                  key={msg.id}
                  className={`group relative rounded-xl border p-3.5 transition-colors ${
                    msg.isAi
                      ? "border-purple-500/25 bg-gradient-to-br from-purple-950/30 via-[#11131e] to-[#0e1018]"
                      : msg.pinned
                        ? "border-amber-500/30 bg-[#121420]"
                        : "border-transparent hover:border-white/10 hover:bg-[#10121c]"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-bold text-white shadow"
                      style={{ backgroundColor: msg.authorColor }}
                    >
                      {msg.isAi ? (
                        <Bot className="h-4 w-4" />
                      ) : (
                        msg.authorName.charAt(0)
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-white">
                          {msg.authorName}
                        </span>
                        {msg.isAi ? (
                          <span className="rounded bg-purple-500/20 px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase text-purple-300">
                            AI COPILOT • {msg.aiModel ?? "relay"}
                          </span>
                        ) : (
                          <span className="text-[11px] text-zinc-500">
                            {msg.authorTitle}
                          </span>
                        )}
                        <span className="font-mono text-[11px] text-zinc-500">
                          {formatTime(msg.createdAt)}
                        </span>
                        {msg.pinned && (
                          <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                            <Pin className="h-2.5 w-2.5" />
                            Pinned
                          </span>
                        )}
                      </div>

                      <div className="mt-1.5">
                        <MessageContent content={msg.content} />
                      </div>

                      {/* Reactions & Thread Reply Count */}
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        {msg.reactions.map((rx) => {
                          const mine = user
                            ? rx.userIds.includes(user.userId)
                            : false;
                          return (
                            <button
                              key={rx.emoji}
                              onClick={() =>
                                void handleToggleReaction(msg.id, rx.emoji)
                              }
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs transition-colors ${
                                mine
                                  ? "border-indigo-500/60 bg-indigo-500/20 text-indigo-200"
                                  : "border-white/10 bg-[#151826] text-zinc-300 hover:border-white/25"
                              }`}
                            >
                              <span>{rx.emoji}</span>
                              <span className="font-mono text-[11px]">
                                {rx.count}
                              </span>
                            </button>
                          );
                        })}

                        {msg.replyCount > 0 && (
                          <button
                            onClick={() => {
                              setThreadParent(msg);
                              setRightTab("thread");
                            }}
                            className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-xs font-medium text-indigo-300 hover:bg-indigo-500/20"
                          >
                            <MessageSquare className="h-3 w-3" />
                            {msg.replyCount}{" "}
                            {msg.replyCount === 1 ? "reply" : "replies"}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Hover Action Toolbar */}
                  <div className="absolute right-3 top-2 hidden items-center gap-1 rounded-lg border border-white/10 bg-[#141724] p-1 shadow-xl group-hover:flex">
                    {QUICK_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        onClick={() => void handleToggleReaction(msg.id, emoji)}
                        className="rounded px-1.5 py-0.5 text-xs hover:bg-white/10"
                      >
                        {emoji}
                      </button>
                    ))}
                    <button
                      onClick={() => {
                        setThreadParent(msg);
                        setRightTab("thread");
                      }}
                      title="Reply in thread"
                      className="rounded p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => void handlePinMessage(msg.id, msg.pinned)}
                      title="Pin message"
                      className="rounded p-1 text-zinc-400 hover:bg-white/10 hover:text-amber-300"
                    >
                      <Pin className="h-3.5 w-3.5" />
                    </button>
                    {isOwn && (
                      <button
                        onClick={() => void handleDeleteMessage(msg.id)}
                        title="Delete"
                        className="rounded p-1 text-zinc-400 hover:bg-white/10 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}

            {/* Live Streaming AI Bubble */}
            {streamingAi && streamingAi.parentId === null && (
              <article className="rounded-xl border border-purple-500/40 bg-gradient-to-br from-purple-950/40 via-[#11131e] to-[#0e1018] p-3.5">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-purple-600 text-white">
                    <Bot className="h-4 w-4 animate-pulse" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-white">
                        Relay AI
                      </span>
                      <span className="rounded bg-purple-500/20 px-1.5 py-0.5 font-mono text-[10px] text-purple-300">
                        STREAMING LIVE...
                      </span>
                    </div>
                    <div className="mt-1.5">
                      <MessageContent
                        content={streamingAi.content || "Thinking..."}
                      />
                    </div>
                  </div>
                </div>
              </article>
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Typing Indicator & Composer */}
        <div className="shrink-0 border-t border-white/10 bg-[#0d0f17]/90 px-4 py-3 sm:px-6">
          <div className="mx-auto max-w-4xl">
            {/* Live Typing + Smart Reply Chips */}
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="h-4 font-mono text-[11px] text-cyan-300">
                {visibleTypers.length > 0 && (
                  <span>
                    {visibleTypers.map((t) => t.userName).join(", ")}{" "}
                    {visibleTypers.length === 1 ? "is" : "are"} typing...
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {smartReplies.map((reply) => (
                  <button
                    key={reply}
                    onClick={() => void handleSendMessage(reply)}
                    className="rounded-full border border-white/10 bg-[#141724] px-2.5 py-1 text-[11px] text-zinc-300 transition-colors hover:border-indigo-500/50 hover:text-white"
                  >
                    ✦ {reply}
                  </button>
                ))}
              </div>
            </div>

            {/* Composer Box */}
            <div className="overflow-hidden rounded-xl border border-white/15 bg-[#121521] focus-within:border-indigo-500/70">
              <textarea
                rows={2}
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  emitTypingHeartbeat();
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void handleSendMessage();
                  }
                }}
                placeholder={
                  activeChannel?.type === "ai"
                    ? "Ask Relay AI anything (architecture, debugging, SQL, code)..."
                    : `Message #${activeChannel?.name ?? "general"} — tag @RelayAI to stream an AI reply`
                }
                className="w-full resize-none bg-transparent px-4 pt-3 text-sm text-white placeholder:text-zinc-500 focus:outline-none"
              />
              <div className="flex items-center justify-between border-t border-white/5 px-3 py-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) =>
                        prev.includes("@RelayAI")
                          ? prev
                          : `@RelayAI ${prev}`.trimStart()
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-purple-500/30 bg-purple-500/10 px-2.5 py-1 text-[11px] font-medium text-purple-300 hover:bg-purple-500/20"
                  >
                    <Sparkles className="h-3 w-3" />
                    @RelayAI
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft(
                        (prev) => `${prev}${prev ? "\n" : ""}\`\`\`ts\n\n\`\`\``
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-zinc-300 hover:bg-white/10"
                  >
                    <Code2 className="h-3 w-3" />
                    Code
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!draft.trim() || sending}
                  onClick={() => void handleSendMessage()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-500 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-400 disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" />
                  Send
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* RIGHT CONTEXTUAL DRAWER (THREAD / AI COPILOT / TASKS) */}
      {rightTab && (
        <aside className="hidden w-80 shrink-0 flex-col border-l border-white/10 bg-[#0d0f17] xl:flex 2xl:w-96">
          {/* Tabs Header */}
          <div className="flex h-14 items-center justify-between border-b border-white/10 px-3">
            <div className="flex gap-1">
              {[
                { id: "copilot" as const, label: "AI Copilot" },
                { id: "tasks" as const, label: `Tasks (${tasks.length})` },
                ...(threadParent
                  ? [{ id: "thread" as const, label: "Thread" }]
                  : []),
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setRightTab(tab.id)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    rightTab === tab.id
                      ? "bg-indigo-500/20 text-white"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <button
              onClick={() => setRightTab(null)}
              className="rounded p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Drawer Content */}
          <div className="flex-1 overflow-y-auto p-4">
            {rightTab === "copilot" && (
              <div className="space-y-4">
                <div className="rounded-xl border border-purple-500/30 bg-purple-950/20 p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-purple-200">
                    <Sparkles className="h-4 w-4 text-purple-400" />
                    CHANNEL COPILOT (#{activeChannel?.name})
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                    Summarize active discussions, extract tasks, or ask
                    engineering questions grounded in this channel.
                  </p>
                  <div className="mt-3 flex gap-2">
                    <button
                      onClick={() => void handleSummarizeChannel(false)}
                      disabled={summarizing}
                      className="flex-1 rounded-lg bg-purple-500/25 py-2 text-xs font-medium text-purple-200 hover:bg-purple-500/35"
                    >
                      {summarizing ? "Summarizing..." : "Summarize"}
                    </button>
                    <button
                      onClick={() => void handleSummarizeChannel(true)}
                      disabled={summarizing}
                      className="flex-1 rounded-lg bg-emerald-500/20 py-2 text-xs font-medium text-emerald-200 hover:bg-emerald-500/30"
                    >
                      Extract Tasks
                    </button>
                  </div>
                </div>

                {aiSummary && (
                  <div className="rounded-xl border border-white/10 bg-[#121521] p-4">
                    <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-purple-300">
                      LATEST SUMMARY
                    </p>
                    <MessageContent content={aiSummary} />
                  </div>
                )}

                <div>
                  <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                    ONE-CLICK AI PROMPTS
                  </p>
                  <div className="space-y-1.5">
                    {[
                      "@RelayAI explain how SSE real-time sync works here",
                      "@RelayAI recommend PostgreSQL indexes for messages",
                      "@RelayAI summarize blockers and next steps",
                    ].map((prompt) => (
                      <button
                        key={prompt}
                        onClick={() => void handleSendMessage(prompt)}
                        className="w-full rounded-lg border border-white/10 bg-[#121521] px-3 py-2 text-left text-xs text-zinc-300 transition-colors hover:border-purple-500/40 hover:text-white"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {rightTab === "tasks" && (
              <div className="space-y-4">
                <form onSubmit={handleAddTask} className="flex gap-1.5">
                  <input
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    placeholder="Add action item..."
                    className="flex-1 rounded-lg border border-white/15 bg-[#121521] px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-indigo-500 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-400"
                  >
                    Add
                  </button>
                </form>

                <button
                  onClick={() => void handleSummarizeChannel(true)}
                  disabled={summarizing}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 py-2 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {summarizing
                    ? "Scanning messages..."
                    : "Auto-Extract Tasks from Chat"}
                </button>

                <div className="space-y-2">
                  {tasks.length === 0 ? (
                    <p className="py-8 text-center text-xs text-zinc-500">
                      No tasks in #{activeChannel?.name} yet.
                    </p>
                  ) : (
                    tasks.map((task) => (
                      <button
                        key={task.id}
                        onClick={() => void handleToggleTask(task)}
                        className="flex w-full items-start gap-2.5 rounded-xl border border-white/10 bg-[#121521] p-3 text-left transition-colors hover:border-white/25"
                      >
                        {task.status === "done" ? (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                        ) : (
                          <Circle className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-xs font-medium ${
                              task.status === "done"
                                ? "text-zinc-500 line-through"
                                : "text-zinc-100"
                            }`}
                          >
                            {task.title}
                          </p>
                          <div className="mt-1.5 flex items-center gap-2 font-mono text-[10px]">
                            <span className="text-zinc-400">
                              {task.assigneeName}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 uppercase ${
                                task.priority === "high"
                                  ? "bg-rose-500/20 text-rose-300"
                                  : "bg-indigo-500/20 text-indigo-300"
                              }`}
                            >
                              {task.priority}
                            </span>
                          </div>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}

            {rightTab === "thread" && threadParent && (
              <div className="flex h-full flex-col justify-between gap-4">
                <div className="space-y-4">
                  {/* Parent Message */}
                  <div className="rounded-xl border border-indigo-500/30 bg-[#121521] p-3">
                    <p className="text-xs font-semibold text-white">
                      {threadParent.authorName}
                    </p>
                    <div className="mt-1">
                      <MessageContent content={threadParent.content} />
                    </div>
                  </div>

                  <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                    {threadMessages.length} REPLIES
                  </p>

                  <div className="space-y-3">
                    {threadMessages.map((reply) => (
                      <div
                        key={reply.id}
                        className="rounded-lg border border-white/10 bg-[#10121c] p-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-white">
                            {reply.authorName}
                          </span>
                          <span className="font-mono text-[10px] text-zinc-500">
                            {formatTime(reply.createdAt)}
                          </span>
                        </div>
                        <div className="mt-1">
                          <MessageContent content={reply.content} />
                        </div>
                      </div>
                    ))}

                    {streamingAi &&
                      streamingAi.parentId === threadParent.id && (
                        <div className="rounded-lg border border-purple-500/30 bg-purple-950/20 p-3">
                          <span className="font-mono text-[10px] text-purple-300">
                            RELAY AI STREAMING...
                          </span>
                          <div className="mt-1">
                            <MessageContent
                              content={streamingAi.content || "Thinking..."}
                            />
                          </div>
                        </div>
                      )}
                  </div>
                </div>

                {/* Thread Reply Composer */}
                <div className="border-t border-white/10 pt-3">
                  <textarea
                    rows={2}
                    value={threadDraft}
                    onChange={(e) => setThreadDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        void handleSendMessage(threadDraft, threadParent.id);
                      }
                    }}
                    placeholder="Reply in thread (tag @RelayAI)..."
                    className="w-full resize-none rounded-lg border border-white/15 bg-[#121521] p-2.5 text-xs text-white placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    onClick={() =>
                      void handleSendMessage(threadDraft, threadParent.id)
                    }
                    disabled={!threadDraft.trim()}
                    className="mt-2 w-full rounded-lg bg-indigo-500 py-2 text-xs font-semibold text-white hover:bg-indigo-400 disabled:opacity-40"
                  >
                    Reply in Thread
                  </button>
                </div>
              </div>
            )}
          </div>
        </aside>
      )}

      {/* Cmd+K Command Palette */}
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        channels={channels}
        onSelectChannel={(id) => {
          setActiveChannelId(id);
          setThreadParent(null);
        }}
        onTriggerAiSummary={() => void handleSummarizeChannel(true)}
      />
    </div>
  );
}
