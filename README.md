# Sage — AI Assistant

A clean, general-purpose AI chat assistant built with **Next.js (App Router) + React**. Think of it as a minimal ChatGPT/Claude-style interface you can run and customize yourself.

## Features

- **Chat with streaming replies** — responses stream in word by word
- **Multiple conversations** — sidebar with new chat, switch, and delete
- **Saved history** — conversations persist in your browser (localStorage)
- **Light & dark mode** — toggle in the sidebar, remembered across sessions
- **File attachments** — attach images (for vision models) or text files
- **Markdown rendering** — headings, lists, links, and code blocks with a copy button

## Run it

```bash
npm install
npm run dev
```

Open **http://localhost:3000**.

It runs immediately with **no API key** in a demo mode that streams placeholder replies so you can see every feature working.

> Requires Node.js 18.17 or newer. Check with `node -v`.

## Get real answers (add a model)

Copy the example env file and add one key:

```bash
cp .env.example .env.local
```

Then edit `.env.local`:

```
# Claude
ANTHROPIC_API_KEY=sk-ant-...
ANTHROPIC_MODEL=claude-sonnet-4-6

# or OpenAI
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4.1
```

Restart the dev server (`Ctrl+C`, then `npm run dev`). The app auto-detects the key — the sidebar shows whether it's using the demo engine, Claude, or OpenAI.

## How it works

- `app/page.js` — all the UI state: conversations, theme, attachments, streaming.
- `app/api/chat/route.js` — the backend. Streams from Anthropic or OpenAI when a key is present, otherwise streams a demo reply. This is the only file you touch to change the model or system prompt.
- `lib/Markdown.js` — a small, dependency-free Markdown renderer.
- `lib/storage.js` — localStorage helpers.
- `components/` — Sidebar, MessageBubble, Composer.

## Customize

- **System prompt / personality:** edit `SYSTEM_PROMPT` in `app/api/chat/route.js`.
- **Starter suggestions:** edit `SUGGESTIONS` in `app/page.js`.
- **Colors:** edit the `--accent` and theme variables at the top of `app/globals.css`.
- **App name:** change "Sage" in `components/Sidebar.js` and `app/layout.js`.

## Notes

- Attachment data isn't persisted to storage (only the filename), to keep saved history small.
- This is a starting point, not production-hardened — no auth, rate limiting, or server-side history.
