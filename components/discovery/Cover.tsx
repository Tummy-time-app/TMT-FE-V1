"use client";

import { useState } from "react";
import { cn } from "@/lib/utils/cn";

const PALETTES: [string, string, string][] = [
  ["#e3391b", "#f0a31a", "#fffcf6"],
  ["#1d5a3b", "#f0a31a", "#fffcf6"],
  ["#15110e", "#e3391b", "#f5efe4"],
  ["#f0a31a", "#15110e", "#15110e"],
  ["#6a2c5a", "#f0a31a", "#fffcf6"],
  ["#2c5fd6", "#f5efe4", "#fffcf6"],
  ["#b92a10", "#1d5a3b", "#fffcf6"],
];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Photo when the vendor has one; otherwise deterministic poster art from
 * the name (colour field + oversized initial + motif) so a missing image
 * still looks designed rather than broken.
 */
export function Cover({
  src,
  name,
  className,
  rounded = "rounded-[18px]",
  dim = false,
  children,
}: {
  src?: string | null;
  name: string;
  className?: string;
  rounded?: string;
  dim?: boolean;
  children?: React.ReactNode;
}) {
  const [failed, setFailed] = useState(false);
  const h = hash(name || "tt");
  const [bg, fg, ink] = PALETTES[h % PALETTES.length];
  const motif = h % 3;
  const letter = (name || "T").trim()[0]?.toUpperCase() ?? "T";

  return (
    <div className={cn("relative isolate overflow-hidden", rounded, className)} style={{ background: bg }}>
      {src && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={name}
          loading="lazy"
          onError={() => setFailed(true)}
          className={cn("absolute inset-0 size-full object-cover transition-transform duration-700 ease-[var(--ease-out-expo)] group-hover:scale-[1.04]", dim && "grayscale")}
        />
      ) : (
        <div className={cn("absolute inset-0", dim && "grayscale")} aria-hidden>
          <svg className="absolute inset-0 size-full" preserveAspectRatio="xMidYMid slice" viewBox="0 0 400 260">
            {motif === 0 && (
              <g fill={fg} opacity=".9">
                <circle cx="330" cy="40" r="90" />
                <circle cx="330" cy="40" r="56" fill={bg} />
                <circle cx="330" cy="40" r="26" />
              </g>
            )}
            {motif === 1 && (
              <g stroke={fg} strokeWidth="14" fill="none" opacity=".85">
                {Array.from({ length: 7 }).map((_, i) => (
                  <path key={i} d={`M${-40 + i * 70},280 Q${20 + i * 70},140 ${-40 + i * 70},0`} />
                ))}
              </g>
            )}
            {motif === 2 && (
              <g fill={fg} opacity=".85">
                {Array.from({ length: 30 }).map((_, i) => (
                  <circle key={i} cx={(i % 6) * 80 + (Math.floor(i / 6) % 2) * 40} cy={Math.floor(i / 6) * 60} r="11" />
                ))}
              </g>
            )}
          </svg>
          <span
            className="t-display absolute -bottom-[0.18em] left-3 select-none leading-none"
            style={{ color: ink, fontSize: "clamp(90px, 42%, 220px)", opacity: 0.95 }}
          >
            {letter}
          </span>
        </div>
      )}
      <div className="grain pointer-events-none absolute inset-0" />
      {children}
    </div>
  );
}
