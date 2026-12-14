"use client";

import { cn } from "@/lib/utils/cn";
import { Icon } from "./Icon";

/** Quantity pill: − n +. Goes to a trash icon at the floor when `removable`. */
export function Stepper({
  value,
  onChange,
  min = 0,
  max = 99,
  size = "md",
  className,
  tone = "light",
}: {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  size?: "sm" | "md";
  className?: string;
  tone?: "light" | "dark";
}) {
  const h = size === "sm" ? "h-9" : "h-11";
  const btn = size === "sm" ? "size-9" : "size-11";
  return (
    <div
      className={cn(
        "inline-flex items-center rounded-full",
        tone === "dark" ? "bg-ink text-paper" : "border border-[var(--hair-strong)] bg-chalk",
        h,
        className,
      )}
    >
      <button
        type="button"
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        className={cn("grid place-items-center rounded-full transition-colors disabled:opacity-30", btn, tone === "dark" ? "hover:bg-paper/10" : "hover:bg-paper-2")}
        aria-label="Decrease"
      >
        <Icon name={value === 1 && min === 0 ? "trash" : "minus"} size={size === "sm" ? 14 : 16} strokeWidth={2.2} />
      </button>
      <span key={value} className="t-num min-w-6 text-center text-[14px] font-semibold" style={{ animation: "rise .3s var(--ease-spring) both" }}>
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        className={cn("grid place-items-center rounded-full transition-colors disabled:opacity-30", btn, tone === "dark" ? "hover:bg-paper/10" : "hover:bg-paper-2")}
        aria-label="Increase"
      >
        <Icon name="plus" size={size === "sm" ? 14 : 16} strokeWidth={2.2} />
      </button>
    </div>
  );
}
