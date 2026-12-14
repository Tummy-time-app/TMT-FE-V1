"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import { Icon } from "@/components/ds/Icon";
import { Logo } from "@/components/ds/Layout";

export interface WizardStep {
  id: string;
  label: string;
  done?: boolean;
  flagged?: boolean;
}

/** Long-form onboarding: step rail on the left, one step at a time on the right. */
export function WizardFrame({
  accent,
  eyebrow,
  title,
  steps,
  current,
  onStep,
  exit,
  children,
}: {
  accent: "vendor" | "rider";
  eyebrow: string;
  title: ReactNode;
  steps: WizardStep[];
  current: string;
  onStep?: (id: string) => void;
  exit?: { href: string; label: string };
  children: ReactNode;
}) {
  const idx = steps.findIndex((s) => s.id === current);
  return (
    <div data-accent={accent} className="min-h-screen bg-paper lg:grid lg:grid-cols-[340px_1fr]">
      <aside className="grain relative bg-ink px-6 py-6 text-paper lg:sticky lg:top-0 lg:h-screen lg:px-8 lg:py-8">
        <div className="flex items-center justify-between">
          <Logo mono />
          {exit && <Link href={exit.href} className="text-[13px] text-paper/50 hover:text-paper">{exit.label}</Link>}
        </div>
        <p className="t-eyebrow mt-10 !text-[var(--accent)] max-lg:hidden">{eyebrow}</p>
        <h1 className="t-display mt-2 text-[38px] max-lg:hidden">{title}</h1>
        <ol className="mt-8 hidden space-y-1 lg:block">
          {steps.map((s, i) => {
            const active = s.id === current;
            return (
              <li key={s.id}>
                <button
                  onClick={() => onStep?.(s.id)}
                  disabled={!onStep}
                  className={cn("flex w-full items-center gap-3 rounded-[12px] px-3 py-2.5 text-left text-[14.5px] transition-colors", active ? "bg-paper/10 text-paper" : "text-paper/55 hover:text-paper")}
                >
                  <span
                    className={cn(
                      "t-num grid size-7 shrink-0 place-items-center rounded-full border text-[12px] font-bold",
                      s.flagged ? "border-pepper bg-pepper text-paper" : s.done ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]" : active ? "border-paper text-paper" : "border-paper/25",
                    )}
                  >
                    {s.flagged ? "!" : s.done ? <Icon name="check" size={13} strokeWidth={3} /> : i + 1}
                  </span>
                  {s.label}
                </button>
              </li>
            );
          })}
        </ol>
        <div className="mt-6 flex gap-1 lg:hidden">
          {steps.map((s, i) => <span key={s.id} className={cn("h-1 flex-1 rounded-full", i <= idx ? "bg-[var(--accent)]" : "bg-paper/15")} />)}
        </div>
        <p className="mt-3 text-[13px] text-paper/60 lg:hidden">Step {idx + 1} of {steps.length} · {steps[idx]?.label}</p>
      </aside>
      <main className="page-enter px-5 py-10 sm:px-12 lg:py-16">
        <div className="mx-auto max-w-2xl">{children}</div>
      </main>
    </div>
  );
}

export function StepHeader({ n, title, sub }: { n: number; title: string; sub?: string }) {
  return (
    <header className="mb-8">
      <p className="t-num text-[13px] text-mute">Step {String(n).padStart(2, "0")}</p>
      <h2 className="t-display mt-1 text-[clamp(34px,4.5vw,52px)]">{title}</h2>
      {sub && <p className="mt-2 text-[15.5px] text-mute">{sub}</p>}
    </header>
  );
}
