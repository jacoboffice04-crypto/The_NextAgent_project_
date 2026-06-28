"use client";

import Markdown from "@/lib/Markdown";
import Logo from "@/components/Logo";

export default function MessageBubble({ message, streaming, onExpandImage }) {
  const isUser = message.role === "user";
  const atts = message.attachments || [];

  return (
    <div className={`bubble-row ${isUser ? "user" : "assistant"}`}>
      <div className="avatar">{isUser ? "You" : <Logo size={30} />}</div>
      <div className="bubble">
        {atts.length > 0 && (
          <div className="att-row">
            {atts.map((a, i) =>
              a.kind === "image" && a.preview ? (
                <img
                  key={i}
                  className="att-img"
                  src={a.preview}
                  alt={a.name}
                  onClick={() => onExpandImage?.(a.preview)}
                  title="Click to expand"
                />
              ) : (
                <span key={i} className="att-file">
                  📄 {a.name}
                </span>
              )
            )}
          </div>
        )}
        {isUser ? (
          <div className="user-text">{message.content}</div>
        ) : (
          <>
            <Markdown text={message.content} />
            {streaming && <span className="cursor-blink" />}
          </>
        )}
      </div>
    </div>
  );
}
