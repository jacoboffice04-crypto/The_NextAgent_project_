"use client";

import { useId } from "react";

// App logo: a stylised "N" with a gradient sparkle, on a black rounded tile.
// Self-contained SVG (its own background), so it stays crisp at any size.
export default function Logo({ size = 30 }) {
  const id = useId();
  const nGrad = `n-${id}`;
  const starGrad = `s-${id}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label="The NextGen Agents logo"
      style={{ display: "block", borderRadius: "22%" }}
    >
      <defs>
        <linearGradient id={nGrad} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#9aa3b3" />
        </linearGradient>
        <linearGradient id={starGrad} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor="#d08bff" />
          <stop offset="0.55" stopColor="#9a6bff" />
          <stop offset="1" stopColor="#5566f0" />
        </linearGradient>
      </defs>

      <rect x="0" y="0" width="100" height="100" rx="22" fill="#000000" />

      {/* Letter N */}
      <text
        x="44"
        y="75"
        textAnchor="middle"
        fontFamily="'Arial Black', Arial, Helvetica, sans-serif"
        fontWeight="900"
        fontSize="66"
        fill={`url(#${nGrad})`}
      >
        N
      </text>

      {/* 4-point sparkle, top-right */}
      <path
        d="M75 12 L79.5 26 L93 30.5 L79.5 35 L75 49 L70.5 35 L57 30.5 L70.5 26 Z"
        fill={`url(#${starGrad})`}
      />
    </svg>
  );
}
