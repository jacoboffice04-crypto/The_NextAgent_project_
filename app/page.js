"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Sidebar from "@/components/Sidebar";
import MessageBubble from "@/components/MessageBubble";
import Composer from "@/components/Composer";
import Logo from "@/components/Logo";
import { loadChats, saveChats, loadTheme, saveTheme, newChat } from "@/lib/storage";

const SUGGESTIONS = [];

function readFile(file) {
  return new Promise((resolve) => {
    const isImage = file.type.startsWith("image/");
    const reader = new FileReader();
    reader.onload = () => {
      if (isImage) {
        const dataUrl = reader.result;
        const base64 = String(dataUrl).split(",")[1];
        resolve({
          kind: "image",
          name: file.name,
          mediaType: file.type,
          data: base64,
          preview: dataUrl,
        });
      } else {
        resolve({ kind: "text", name: file.name, mediaType: file.type || "text/plain", text: String(reader.result) });
      }
    };
    if (isImage) reader.readAsDataURL(file);
    else reader.readAsText(file);
  });
}

export default function Home() {
  const [chats, setChats] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [streaming, setStreaming] = useState(false);
  const [theme, setTheme] = useState("light");
  const [source, setSource] = useState("demo");
  const [sideOpen, setSideOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [lightbox, setLightbox] = useState(null); // expanded image src, or null

  const threadRef = useRef(null);

  // hydrate from storage
  useEffect(() => {
    const t = loadTheme();
    setTheme(t);
    document.documentElement.setAttribute("data-theme", t);
    const stored = loadChats();
    if (stored.length) {
      setChats(stored);
      setActiveId(stored[0].id);
    } else {
      const c = newChat();
      setChats([c]);
      setActiveId(c.id);
    }
    setHydrated(true);
  }, []);

  // close the image lightbox on Escape
  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e) => e.key === "Escape" && setLightbox(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox]);

  // show the correct model label on load (before any message is sent)
  useEffect(() => {
    fetch("/api/chat")
      .then((r) => r.json())
      .then((d) => d?.source && setSource(d.source))
      .catch(() => {});
  }, []);

  // persist
  useEffect(() => {
    if (hydrated) saveChats(chats);
  }, [chats, hydrated]);

  const active = chats.find((c) => c.id === activeId) || null;
  const messages = active?.messages || [];

  useEffect(() => {
    const el = threadRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, streaming]);

  const updateActive = useCallback(
    (updater) => {
      setChats((prev) =>
        prev.map((c) => (c.id === activeId ? { ...c, ...updater(c), updatedAt: Date.now() } : c))
      );
    },
    [activeId]
  );

  function handleNew() {
    const c = newChat();
    setChats((prev) => [c, ...prev]);
    setActiveId(c.id);
    setSideOpen(false);
  }

  function handleDelete(id) {
    setChats((prev) => {
      const next = prev.filter((c) => c.id !== id);
      if (id === activeId) {
        if (next.length) setActiveId(next[0].id);
        else {
          const c = newChat();
          next.unshift(c);
          setActiveId(c.id);
        }
      }
      return next;
    });
  }

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    saveTheme(next);
    document.documentElement.setAttribute("data-theme", next);
  }

  async function handleAttach(files) {
    const read = await Promise.all(files.map(readFile));
    setAttachments((prev) => [...prev, ...read]);
  }

  async function send(textOverride) {
    const content = (textOverride ?? input).trim();
    if ((!content && attachments.length === 0) || streaming) return;

    const userMsg = { id: crypto.randomUUID(), role: "user", content, attachments };
    const assistantMsg = { id: crypto.randomUUID(), role: "assistant", content: "" };

    const isFirst = messages.length === 0;
    updateActive((c) => ({
      title: isFirst && content ? content.slice(0, 40) : c.title,
      messages: [...c.messages, userMsg, assistantMsg],
    }));

    setInput("");
    setAttachments([]);
    setStreaming(true);

    // build payload (strip preview, keep data the model needs)
    const payloadMessages = [...messages, userMsg].map((m) => ({
      role: m.role,
      content: m.content,
      attachments: (m.attachments || []).map((a) => ({
        kind: a.kind,
        name: a.name,
        mediaType: a.mediaType,
        data: a.data,
        text: a.text,
      })),
    }));

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: payloadMessages }),
      });
      setSource(res.headers.get("x-source") || "demo");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        const snapshot = acc;
        updateActive((c) => ({
          messages: c.messages.map((m) => (m.id === assistantMsg.id ? { ...m, content: snapshot } : m)),
        }));
      }
    } catch (e) {
      updateActive((c) => ({
        messages: c.messages.map((m) =>
          m.id === assistantMsg.id
            ? { ...m, content: "Couldn't reach the server. Make sure the dev server is running." }
            : m
        ),
      }));
    } finally {
      setStreaming(false);
    }
  }

  if (!hydrated) return <div className="boot" />;

  return (
    <div className={`app ${messages.length > 0 ? "chatting" : ""}`}>
      <div className="bg-gradient" aria-hidden="true" />
      {sideOpen && <div className="scrim" onClick={() => setSideOpen(false)} />}
      <Sidebar
        chats={chats}
        activeId={activeId}
        onSelect={(id) => {
          setActiveId(id);
          setSideOpen(false);
        }}
        onNew={handleNew}
        onDelete={handleDelete}
        theme={theme}
        onToggleTheme={toggleTheme}
        source={source}
        open={sideOpen}
        onClose={() => setSideOpen(false)}
      />

      <main className="main">
        <header className="topbar">
          <button className="icon-btn menu-btn" onClick={() => setSideOpen(true)} aria-label="Open menu">
            ☰
          </button>
          <span className="topbar-title">{active?.title || "New chat"}</span>
        </header>

        <div className="thread" ref={threadRef}>
          {messages.length === 0 ? (
            <div className="welcome">
              <div className="welcome-mark"><Logo size={56} /></div>
              <h1>The NextGen Agents</h1>
              <p>Product Comparison Analyst — paste a product report and I&apos;ll compare it against the reference (or paste two products) and pick a winner.</p>
              {SUGGESTIONS.length > 0 && (
                <div className="welcome-grid">
                  {SUGGESTIONS.map((s, i) => (
                    <button key={i} className="welcome-card" onClick={() => send(s)}>
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="thread-inner">
              {messages.map((m, i) => (
                <MessageBubble
                  key={m.id || i}
                  message={m}
                  streaming={streaming && i === messages.length - 1 && m.role === "assistant" && !m.content}
                  onExpandImage={setLightbox}
                />
              ))}
            </div>
          )}
        </div>

        <Composer
          value={input}
          onChange={setInput}
          onSend={() => send()}
          onAttach={handleAttach}
          attachments={attachments}
          onRemoveAttachment={(i) => setAttachments((prev) => prev.filter((_, idx) => idx !== i))}
          onExpandImage={setLightbox}
          disabled={streaming}
        />
      </main>

      {lightbox && (
        <div className="lightbox" onClick={() => setLightbox(null)}>
          <button className="lightbox-close" onClick={() => setLightbox(null)} aria-label="Close image">
            ✕
          </button>
          <img className="lightbox-img" src={lightbox} alt="Expanded attachment" onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </div>
  );
}
