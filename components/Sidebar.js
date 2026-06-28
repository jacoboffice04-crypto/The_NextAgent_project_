"use client";

import Logo from "@/components/Logo";

export default function Sidebar({
  chats,
  activeId,
  onSelect,
  onNew,
  onDelete,
  theme,
  onToggleTheme,
  source,
  open,
  onClose,
}) {
  return (
    <aside className={`sidebar ${open ? "open" : ""}`}>
      <div className="sidebar-top">
        <div className="brand">
          <span className="brand-mark"><Logo size={30} /></span>
          <span className="brand-name">The NextGen Agents</span>
        </div>
        <button className="icon-btn close-side" onClick={onClose} aria-label="Close menu">
          ✕
        </button>
      </div>

      <button className="new-chat" onClick={onNew}>
        <span>+</span> New chat
      </button>

      <div className="chat-list">
        {chats.length === 0 && <div className="chat-empty">No conversations yet</div>}
        {chats.map((c) => (
          <div
            key={c.id}
            className={`chat-item ${c.id === activeId ? "active" : ""}`}
            onClick={() => onSelect(c.id)}
          >
            <span className="chat-title">{c.title || "New chat"}</span>
            <button
              className="chat-del"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(c.id);
              }}
              aria-label="Delete conversation"
              title="Delete"
            >
              🗑
            </button>
          </div>
        ))}
      </div>

      <div className="sidebar-foot">
        <button className="theme-toggle" onClick={onToggleTheme}>
          {theme === "dark" ? "☀ Light mode" : "☾ Dark mode"}
        </button>
        <div className="source-line">
          Model:{" "}
          <b>
            {source === "aicore"
              ? "SAP AI Core (Claude)"
              : source === "anthropic"
              ? "Claude"
              : source === "openai"
              ? "gpt-5.4"
              : "Demo (no key)"}
          </b>
        </div>
      </div>
    </aside>
  );
}
