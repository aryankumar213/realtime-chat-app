# Relay AI — Real-Time Team Chat & Built-in Engineering Copilot

An AI-native, full-stack real-time team workspace built with **Next.js 15 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS v4**, **PostgreSQL + Drizzle ORM**, **Server-Sent Events (SSE)**, and **streaming AI Copilot** (Gemini / OpenAI + built-in zero-config fallback).

---

## Key Features

- **Real-Time Multi-User Sync (SSE):** Live channel messages, nested thread replies, emoji reactions, active typing indicators (`typing_events` with 4.5s TTL), and online presence synced across tabs in real time.
- **Built-in `@RelayAI` Streaming Copilot:**
  - Tag `@RelayAI` in any channel or thread (or chat 1-on-1 in **Relay AI Copilot**) for token-by-token streaming replies grounded in recent channel context.
  - Supports **Google Gemini** (`GEMINI_API_KEY`) or **OpenAI** (`OPENAI_API_KEY`), with an automatic context-aware built-in streaming fallback so the live demo works without any API keys.
- **1-Click Channel Summarizer & Action-Item Extraction:** Summarizes key decisions & blockers and extracts structured tasks into a persistent PostgreSQL task checklist (`channel_tasks`).
- **Smart Reply Chips & Code Formatting:** Contextual quick-reply suggestions, fenced code blocks with language badges & 1-click Copy, pinned messages, and `Cmd+K` / `Ctrl+K` command palette search.
- **1-Click Demo Teammates:** Switch instantly between **Alex Chen**, **Maya Patel**, and **Jordan Kim** (or create a custom account) to test multi-user real-time chat across two browser windows.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| Frontend | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4 |
| Real-Time | Server-Sent Events (`EventSource`), PostgreSQL presence & typing TTLs |
| Database & ORM | PostgreSQL (Neon / embedded PGlite) + Drizzle ORM |
| Built-in AI | Gemini / OpenAI SSE token streaming + built-in fallback copilot |
| Auth & Validation | JWT HTTP-only cookies (`jose`), `bcryptjs`, Zod |
| Testing & CI | Vitest, GitHub Actions |

---

## Local Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. On first request, PostgreSQL tables and sample channels, messages, threads, reactions, and tasks auto-seed cleanly.

### Optional AI & Database Environment Variables (`.env.local`)
- `DATABASE_URL` — Neon / Supabase PostgreSQL URL (if omitted locally, uses persistent embedded PostgreSQL in `./.pglite`)
- `GEMINI_API_KEY` or `OPENAI_API_KEY` — enables live LLM token streaming (optional; built-in copilot runs automatically without keys)
- `AUTH_SECRET` — random 32+ character JWT secret
