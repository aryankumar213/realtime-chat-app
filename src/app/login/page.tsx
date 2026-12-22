"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Sparkles, UserCheck } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [title, setTitle] = useState("Full-Stack Developer");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDemoUser(
    demoUserId: "usr-alex" | "usr-maya" | "usr-jordan"
  ) {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ demoUserId }),
      });
      if (res.ok) {
        router.push("/");
        router.refresh();
      } else {
        const data = await res.json();
        setError(data.error ?? "Demo login failed.");
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint =
        mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { email, password }
          : { name, title, email, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Authentication failed.");
        return;
      }
      router.push("/");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#090a0f] px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs text-zinc-400 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Relay AI Workspace
        </Link>

        {/* 1-Click Demo Personas */}
        <div className="rounded-xl border border-indigo-500/30 bg-[#10121c] p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-indigo-300">
            <Sparkles className="h-4 w-4" />
            1-CLICK DEMO TEAMMATES
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            Open two browser windows with different personas to watch live SSE
            chat, typing indicators, and @RelayAI streaming:
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {[
              { id: "usr-alex" as const, name: "Alex Chen", role: "Staff Eng" },
              { id: "usr-maya" as const, name: "Maya Patel", role: "Product" },
              { id: "usr-jordan" as const, name: "Jordan Kim", role: "Design" },
            ].map((u) => (
              <button
                key={u.id}
                disabled={loading}
                onClick={() => void handleDemoUser(u.id)}
                className="flex flex-col items-start rounded-lg border border-white/10 bg-[#161926] p-2.5 text-left transition-colors hover:border-indigo-500"
              >
                <span className="flex items-center gap-1 text-xs font-semibold text-white">
                  <UserCheck className="h-3 w-3 text-indigo-400" />
                  {u.name.split(" ")[0]}
                </span>
                <span className="text-[10px] text-zinc-400">{u.role}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Standard Email / Password Auth */}
        <div className="rounded-xl border border-white/10 bg-[#10121c] p-6">
          <div className="mb-5 flex border-b border-white/10">
            <button
              type="button"
              onClick={() => setMode("login")}
              className={`flex-1 pb-2.5 text-xs font-semibold ${
                mode === "login"
                  ? "border-b-2 border-indigo-500 text-white"
                  : "text-zinc-500"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode("register")}
              className={`flex-1 pb-2.5 text-xs font-semibold ${
                mode === "register"
                  ? "border-b-2 border-indigo-500 text-white"
                  : "text-zinc-500"
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === "register" && (
              <>
                <div>
                  <label className="mb-1 block text-xs text-zinc-400">
                    Full Name
                  </label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Aryan Kumar"
                    className="w-full rounded-lg border border-white/15 bg-[#090a0f] px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-zinc-400">
                    Role / Title
                  </label>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#090a0f] px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </>
            )}

            <div>
              <label className="mb-1 block text-xs text-zinc-400">Email</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                className="w-full rounded-lg border border-white/15 bg-[#090a0f] px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-zinc-400">
                Password
              </label>
              <input
                required
                type="password"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-white/15 bg-[#090a0f] px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>

            {error && (
              <p className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-2.5 text-xs text-rose-300">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-indigo-500 py-2.5 text-xs font-semibold text-white hover:bg-indigo-400 disabled:opacity-50"
            >
              {loading
                ? "Authenticating..."
                : mode === "login"
                  ? "Sign In"
                  : "Join Workspace"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
