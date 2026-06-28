"use client";

import { useState } from "react";

// A small, safe-enough Markdown renderer. Handles fenced code blocks,
// headings, bullet/numbered lists, blockquotes, and inline code/bold/italic/links.
// Text is rendered as React elements (not dangerouslySetInnerHTML).

function CodeBlock({ lang, code }) {
  const [copied, setCopied] = useState(false);
  function copy() {
    navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    });
  }
  return (
    <div className="code-block">
      <div className="code-head">
        <span className="code-lang">{lang || "text"}</span>
        <button className="code-copy" onClick={copy}>
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

// Inline tokenizer: returns an array of React nodes.
function renderInline(text, keyBase) {
  const nodes = [];
  // order matters: code first so we don't format inside it
  const pattern = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\*[^*]+\*)|(\[[^\]]+\]\([^)]+\))/g;
  let last = 0;
  let m;
  let i = 0;
  while ((m = pattern.exec(text)) !== null) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    const tok = m[0];
    const k = `${keyBase}-i${i++}`;
    if (tok.startsWith("`")) {
      nodes.push(<code key={k} className="inline-code">{tok.slice(1, -1)}</code>);
    } else if (tok.startsWith("**")) {
      nodes.push(<strong key={k}>{tok.slice(2, -2)}</strong>);
    } else if (tok.startsWith("*")) {
      nodes.push(<em key={k}>{tok.slice(1, -1)}</em>);
    } else if (tok.startsWith("[")) {
      const lm = tok.match(/\[([^\]]+)\]\(([^)]+)\)/);
      if (lm) {
        nodes.push(
          <a key={k} href={lm[2]} target="_blank" rel="noopener noreferrer">
            {lm[1]}
          </a>
        );
      } else nodes.push(tok);
    }
    last = m.index + tok.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

export default function Markdown({ text }) {
  if (!text) return null;
  const blocks = [];
  const parts = text.split(/(```[\s\S]*?```)/g);

  parts.forEach((part, pi) => {
    if (part.startsWith("```")) {
      const m = part.match(/```(\w*)\n?([\s\S]*?)```/);
      blocks.push(<CodeBlock key={`c${pi}`} lang={m?.[1]} code={(m?.[2] || "").replace(/\n$/, "")} />);
      return;
    }
    // process line-based blocks
    const lines = part.split("\n");
    let list = null; // {ordered, items:[]}

    const flushList = (key) => {
      if (!list) return;
      const Tag = list.ordered ? "ol" : "ul";
      blocks.push(
        <Tag key={key}>
          {list.items.map((it, idx) => (
            <li key={idx}>{renderInline(it, `${key}-${idx}`)}</li>
          ))}
        </Tag>
      );
      list = null;
    };

    // Split a "| a | b |" row into trimmed cell strings.
    const cells = (row) =>
      row.replace(/^\s*\|/, "").replace(/\|\s*$/, "").split("|").map((c) => c.trim());
    const isTableRow = (l) => /^\s*\|.*\|\s*$/.test(l);
    const isTableSep = (l) => /^\s*\|?[\s:|-]*-[\s:|-]*\|?\s*$/.test(l) && l.includes("-");

    for (let li = 0; li < lines.length; li++) {
      const line = lines[li];
      const key = `p${pi}-l${li}`;

      // Table: header row + separator row + body rows.
      if (isTableRow(line) && li + 1 < lines.length && isTableSep(lines[li + 1])) {
        flushList(key + "-fl");
        const header = cells(line);
        const rows = [];
        let j = li + 2;
        while (j < lines.length && isTableRow(lines[j])) {
          rows.push(cells(lines[j]));
          j++;
        }
        blocks.push(
          <div className="table-wrap" key={key + "-t"}>
            <table>
              <thead>
                <tr>
                  {header.map((c, ci) => (
                    <th key={ci}>{renderInline(c, `${key}-h${ci}`)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, ri) => (
                  <tr key={ri}>
                    {header.map((_, ci) => (
                      <td key={ci}>{renderInline(r[ci] || "", `${key}-r${ri}c${ci}`)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        li = j - 1;
        continue;
      }

      const h = line.match(/^(#{1,4})\s+(.*)$/);
      const bullet = line.match(/^\s*[-*]\s+(.*)$/);
      const num = line.match(/^\s*\d+\.\s+(.*)$/);
      const quote = line.match(/^>\s?(.*)$/);

      if (bullet) {
        if (!list || list.ordered) flushList(key + "-fl");
        if (!list) list = { ordered: false, items: [] };
        list.items.push(bullet[1]);
        continue;
      }
      if (num) {
        if (!list || !list.ordered) flushList(key + "-fl");
        if (!list) list = { ordered: true, items: [] };
        list.items.push(num[1]);
        continue;
      }
      flushList(key + "-fl");

      if (h) {
        const level = h[1].length;
        const Tag = `h${Math.min(level + 1, 4)}`;
        blocks.push(<Tag key={key}>{renderInline(h[2], key)}</Tag>);
      } else if (quote) {
        blocks.push(<blockquote key={key}>{renderInline(quote[1], key)}</blockquote>);
      } else if (line.trim() === "") {
        // skip empty -> paragraph spacing handled by CSS
      } else {
        blocks.push(<p key={key}>{renderInline(line, key)}</p>);
      }
    }
    flushList(`p${pi}-end`);
  });

  return <div className="markdown">{blocks}</div>;
}
