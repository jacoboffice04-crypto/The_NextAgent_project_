"use client";

import { useRef, useEffect } from "react";

export default function Composer({
  value,
  onChange,
  onSend,
  onAttach,
  attachments,
  onRemoveAttachment,
  onExpandImage,
  disabled,
}) {
  const taRef = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 200) + "px";
  }, [value]);

  function handleKey(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (canSend) onSend();
    }
  }

  // Paste a screenshot / image straight into the composer.
  function handlePaste(e) {
    const items = e.clipboardData?.items;
    if (!items) return;
    const files = [];
    for (const it of items) {
      if (it.kind === "file" && it.type.startsWith("image/")) {
        const f = it.getAsFile();
        if (f) files.push(f);
      }
    }
    if (files.length) {
      e.preventDefault();
      onAttach(files);
    }
  }

  const canSend = !disabled && (value.trim() || attachments.length > 0);

  return (
    <div className="composer-wrap">
      {attachments.length > 0 && (
        <div className="pending-atts">
          {attachments.map((a, i) =>
            a.kind === "image" && a.preview ? (
              <span key={i} className="pending-img">
                <img
                  src={a.preview}
                  alt={a.name}
                  onClick={() => onExpandImage?.(a.preview)}
                  title="Click to expand"
                />
                <button onClick={() => onRemoveAttachment(i)} aria-label="Remove attachment">
                  ✕
                </button>
              </span>
            ) : (
              <span key={i} className="pending-att">
                📄 {a.name}
                <button onClick={() => onRemoveAttachment(i)} aria-label="Remove attachment">
                  ✕
                </button>
              </span>
            )
          )}
        </div>
      )}
      <div className="composer">
        <button
          className="attach-btn"
          onClick={() => fileRef.current?.click()}
          title="Attach image or text file"
          aria-label="Attach a file"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*,.txt,.md,.json,.csv,.js,.ts,.py,.html,.css,.log"
          multiple
          style={{ display: "none" }}
          onChange={(e) => {
            onAttach(Array.from(e.target.files || []));
            e.target.value = "";
          }}
        />
        <textarea
          ref={taRef}
          rows={1}
          value={value}
          placeholder="Message The NextGen Agents…"
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKey}
          onPaste={handlePaste}
          aria-label="Message"
        />
        <button className="send-btn" onClick={onSend} disabled={!canSend} aria-label="Send">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 19V5M5 12l7-7 7 7"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
      <div className="composer-hint">
        Enter to send · Shift+Enter for newline · paste a screenshot or attach with +
      </div>
    </div>
  );
}
