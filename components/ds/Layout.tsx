"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import { initials } from "@/lib/format";
import { Icon, type IconName } from "./Icon";

/** The TummyTime wordmark: a bowl-and-steam mark + set type. */
/**
 * The TummyTime brand mark (public/tummytime-logo.png, the cloche + wordmark).
 * `compact` shows the cloche alone. `mono` is for dark surfaces: the dark-red
 * wordmark in the PNG would disappear there, so it pairs the cloche with a
 * live-text wordmark in the surface's text colour, "Time" in palm gold.
 */
export function Logo({ className, mono = false, compact = false }: { className?: string; mono?: boolean; compact?: boolean }) {
  if (compact) {
    return (
      <span className={cn("inline-flex items-center", className)}>
        <Image src="/tummytime-icon.png" alt="TummyTime" width={119} height={93} className="h-8 w-auto" priority />
      </span>
    );
  }
  if (mono) {
    return (
      <span className={cn("inline-flex items-center gap-1.5", className)}>
        <Image src="/tummytime-icon.png" alt="" width={119} height={93} className="h-8 w-auto" priority />
        <span className="font-display text-[21px] font-extrabold tracking-[-0.03em]">
          Tummy<span className="text-palm">Time</span>
        </span>
      </span>
    );
  }
  return (
    <span className={cn("inline-flex items-center", className)}>
      <Image src="/tummytime-logo.png" alt="TummyTime" width={331} height={93} className="h-11 w-auto" priority />
    </span>
  );
}

export function Avatar({ name, size = 36, className, tone = "ink" }: { name?: string | null; size?: number; className?: string; tone?: "ink" | "accent" | "paper" }) {
  const bg = tone === "accent" ? "bg-[var(--accent)] text-[var(--accent-ink)]" : tone === "paper" ? "bg-paper-2 text-ink" : "bg-ink text-paper";
  return (
    <span
      className={cn("inline-grid shrink-0 place-items-center rounded-full font-display font-bold", bg, className)}
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {initials(name)}
    </span>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  back,
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  back?: { href: string; label: string };
  className?: string;
}) {
  return (
    <header className={cn("mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0" style={{ animation: "rise .7s var(--ease-out-expo) both" }}>
        {back && (
          <Link href={back.href} className="mb-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-mute hover:text-ink">
            <Icon name="arrowLeft" size={15} /> {back.label}
          </Link>
        )}
        {eyebrow && <p className="t-eyebrow mb-3">{eyebrow}</p>}
        <h1 className="text-[34px] sm:text-[44px]">{title}</h1>
        {description && <p className="mt-3 max-w-2xl text-[15.5px] text-mute">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function SectionTitle({ title, eyebrow, action, className }: { title: ReactNode; eyebrow?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("mb-5 flex items-end justify-between gap-4", className)}>
      <div>
        {eyebrow && <p className="t-eyebrow mb-1.5">{eyebrow}</p>}
        <h2 className="text-[24px] sm:text-[28px]">{title}</h2>
      </div>
      {action}
    </div>
  );
}

/** Minimal sparkline from a numeric series. */
export function Sparkline({ data, className, height = 36 }: { data: number[]; className?: string; height?: number }) {
  if (data.length < 2) return null;
  const w = 120;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const span = max - min || 1;
  const pts = data.map((v, i) => [(i / (data.length - 1)) * w, height - 3 - ((v - min) / span) * (height - 6)]);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${height}`} className={cn("w-full", className)} style={{ height }} preserveAspectRatio="none" aria-hidden>
      <path d={`${d} L${w},${height} L0,${height} Z`} fill="var(--accent)" opacity=".1" />
      <path d={d} fill="none" stroke="var(--accent)" strokeWidth="1.75" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

export function Stat({
  label,
  value,
  sub,
  icon,
  trend,
  spark,
  className,
  tone = "default",
}: {
  label: ReactNode;
  value: ReactNode;
  sub?: ReactNode;
  icon?: IconName;
  trend?: { value: string; up?: boolean };
  spark?: number[];
  className?: string;
  tone?: "default" | "ink" | "accent";
}) {
  const toneClass =
    tone === "ink" ? "panel-ink" : tone === "accent" ? "rounded-[20px] bg-[var(--accent)] text-[var(--accent-ink)]" : "panel";
  return (
    <div className={cn("relative flex flex-col overflow-hidden p-5", toneClass, className)}>
      <div className="flex items-center justify-between gap-2">
        <p className={cn("t-eyebrow", tone !== "default" && "!text-current opacity-70")}>{label}</p>
        {icon && <Icon name={icon} size={18} className="opacity-50" />}
      </div>
      <p className="t-num mt-4 text-[30px] font-semibold leading-none tracking-tight sm:text-[34px]">{value}</p>
      <div className="mt-2 flex items-center gap-2 text-[12.5px]">
        {trend && (
          <span className={cn("t-num font-semibold", trend.up ? "text-leaf-bright" : "text-pepper")}>
            {trend.up ? "▲" : "▼"} {trend.value}
          </span>
        )}
        {sub && <span className={cn(tone === "default" ? "text-mute" : "opacity-70")}>{sub}</span>}
      </div>
      {spark && <Sparkline data={spark} className="-mx-5 -mb-5 mt-4 w-[calc(100%+40px)]" />}
    </div>
  );
}

/** Fades children up as they scroll into view. */
export function Reveal({ children, className, delay = 0, as: As = "div" }: { children: ReactNode; className?: string; delay?: number; as?: "div" | "section" | "li" }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <As ref={ref as never} className={cn("reveal", className)} data-shown={shown} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </As>
  );
}

export function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (p: number) => void }) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between gap-3 pt-4">
      <p className="t-num text-[12.5px] text-mute">
        Page {page} / {totalPages}
      </p>
      <div className="flex gap-2">
        <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          <Icon name="chevronLeft" size={15} /> Prev
        </button>
        <button className="btn btn-ghost btn-sm" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
          Next <Icon name="chevronRight" size={15} />
        </button>
      </div>
    </div>
  );
}

/** Key/value row for detail sheets and receipts. */
export function KV({ k, v, mono = false, strong = false }: { k: ReactNode; v: ReactNode; mono?: boolean; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-6 py-1.5 text-[14px]">
      <span className="text-mute">{k}</span>
      <span className={cn("text-right", mono && "t-num", strong && "font-semibold text-ink")}>{v}</span>
    </div>
  );
}
