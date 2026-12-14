"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import { titleCase } from "@/lib/format";
import { Icon, type IconName } from "./Icon";

export type Tone = "neutral" | "pepper" | "palm" | "leaf" | "sky" | "ink" | "plum";

const TONE_CLASS: Record<Tone, string> = {
  neutral: "text-mute",
  pepper: "text-pepper",
  palm: "text-[#b57400]",
  leaf: "text-leaf-bright",
  sky: "text-sky",
  ink: "text-ink",
  plum: "text-plum",
};

/** Maps any backend status string to a tone so stamps read consistently everywhere. */
export function toneForStatus(status: string | null | undefined): Tone {
  const s = (status ?? "").toLowerCase();
  if (/(deliver|complet|approved|verified|active|paid|success|inside|live|open|online|available|settled|credit)/.test(s)) return "leaf";
  if (/(cancel|reject|fail|suspend|expired|outside|out_of_stock|closed|debit|refund|unsupported|revoked)/.test(s)) return "pepper";
  if (/(pending|submit|review|draft|correction|waiting|low|busy|temporar|processing|scheduled)/.test(s)) return "palm";
  if (/(prep|accept|ready|pick|transit|way|assign|arriv|confirmed|in_progress)/.test(s)) return "sky";
  return "neutral";
}

export function Stamp({
  children,
  status,
  tone,
  live = false,
  dot = true,
  className,
}: {
  children?: ReactNode;
  status?: string | null;
  tone?: Tone;
  live?: boolean;
  dot?: boolean;
  className?: string;
}) {
  const t = tone ?? toneForStatus(status);
  return (
    <span className={cn("stamp", dot && "stamp-dot", live && "stamp-live", TONE_CLASS[t], className)}>
      {children ?? titleCase(status)}
    </span>
  );
}

export function Spinner({ size = 18, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={cn("animate-spin", className)} aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".2" strokeWidth="2.5" fill="none" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skel", className)} aria-hidden />;
}

export function SkeletonRows({ rows = 5, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("space-y-3", className)}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4">
          <Skeleton className="size-10 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-1/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <Skeleton className="h-6 w-20" />
        </div>
      ))}
    </div>
  );
}

/**
 * Empty state with an illustrated plate — never a dead end: always offers
 * a next step when one exists.
 */
export function Empty({
  icon = "bag",
  title,
  body,
  action,
  className,
  compact = false,
}: {
  icon?: IconName;
  title: ReactNode;
  body?: ReactNode;
  action?: ReactNode;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div className={cn("flex flex-col items-center text-center", compact ? "py-10" : "py-16 sm:py-20", className)}>
      <div className="relative mb-6">
        <div className="grid size-24 place-items-center rounded-full border-2 border-dashed border-[var(--hair-strong)] bg-chalk">
          <div className="grid size-14 place-items-center rounded-full bg-paper-2 text-ink-3">
            <Icon name={icon} size={26} />
          </div>
        </div>
        <span className="absolute -right-1 top-1 size-3 rounded-full bg-pepper" />
        <span className="absolute -left-2 bottom-3 size-2 rounded-full bg-palm" />
      </div>
      <h3 className="text-[22px]">{title}</h3>
      {body && <p className="mt-2 max-w-sm text-[14.5px] text-mute">{body}</p>}
      {action && <div className="mt-6 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = "That didn't load",
  message,
  onRetry,
  className,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <Empty
      icon="alert"
      title={title}
      body={message ?? "Something went wrong on our end. Give it another go."}
      className={className}
      action={
        onRetry && (
          <button className="btn btn-primary" onClick={onRetry}>
            <Icon name="refresh" size={16} /> Try again
          </button>
        )
      }
    />
  );
}

export function LinkArrow({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-1.5 text-[14px] font-semibold", className)}>
      {children}
      <Icon name="arrowRight" size={16} className="transition-transform duration-300 group-hover:translate-x-1" />
    </Link>
  );
}
