"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils/cn";
import { Icon, type IconName } from "@/components/ds/Icon";
import { DeliveryBike } from "@/components/ds/DeliveryBike";

const STEPS: { label: string; time: string; icon: IconName; title: string; body: string }[] = [
  {
    label: "Order placed",
    time: "7:42 PM",
    icon: "receipt",
    title: "You order.",
    body: "Pick from kitchens, shops and local markets near you. Pay on delivery or straight from your wallet.",
  },
  {
    label: "Mama Put is cooking",
    time: "7:44 PM",
    icon: "flame",
    title: "They cook.",
    body: "The vendor confirms and gets to work. Every status change lands on your ticket the moment it happens.",
  },
  {
    label: "Tunde picked it up",
    time: "7:58 PM",
    icon: "bike",
    title: "We ride.",
    body: "Follow your rider on the map, from the counter to your street — or skip the ride and pick it up yourself.",
  },
  {
    label: "At your gate",
    time: "8:09 PM",
    icon: "home",
    title: "You eat.",
    body: "Give the rider your 4-digit handover PIN. No PIN, no handover — your food only goes to you.",
  },
];

/** Sample order ticket; `current` is the furthest step reached. */
function Ticket({ current }: { current: number }) {
  return (
    <div className="ticket w-[300px] rotate-[2.5deg] p-5 [--ticket-pad:20px] sm:w-[340px]">
      <span className="t-eyebrow">Order #TT4821</span>
      <p className="mt-3 font-display text-[22px] font-bold leading-tight">Smoky party jollof, double chicken</p>
      <p className="t-num mt-1 text-[13px] text-mute">2 items · ₦7,450</p>
      <div className="ticket-tear" />
      <ol className="space-y-3.5">
        {STEPS.map((s, i) => {
          const done = i <= current;
          return (
            <li key={s.label} className="flex items-center gap-3">
              <span
                className={cn(
                  "grid size-8 shrink-0 place-items-center rounded-full transition-all duration-500",
                  done ? "bg-ink text-paper" : "bg-paper-2 text-mute-2",
                  i === current && "ring-4 ring-pepper/20",
                )}
              >
                <Icon name={s.icon} size={15} strokeWidth={2} />
              </span>
              <span className={cn("flex-1 text-[14px] transition-colors duration-500", done ? "font-semibold text-ink" : "text-mute-2")}>{s.label}</span>
              <span className={cn("t-num text-[12px] transition-opacity duration-500", done ? "opacity-100" : "opacity-0")}>{s.time}</span>
            </li>
          );
        })}
      </ol>
      <div className="ticket-tear" />
      <div
        className={cn(
          "-mx-2 flex items-center justify-between rounded-[12px] px-2 py-1 transition-colors duration-500",
          current === STEPS.length - 1 && "bg-palm-soft",
        )}
      >
        <span className="text-[12.5px] text-mute">Handover PIN</span>
        <span className="t-num text-[20px] font-bold tracking-[0.3em]">4 8 2 1</span>
      </div>
    </div>
  );
}

/**
 * Pinned scroll story: the section is several screens tall, its inner stage
 * sticks below the header, and scroll progress through the section walks the
 * ticket through each order step.
 */
export function OrderJourney() {
  const ref = useRef<HTMLElement>(null);
  const [step, setStep] = useState(0);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let raf = 0;
    const measure = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const travel = el.offsetHeight - window.innerHeight;
      const p = travel > 0 ? Math.min(1, Math.max(0, -r.top / travel)) : 0;
      setProgress(p);
      setStep(Math.min(STEPS.length - 1, Math.floor(p * STEPS.length)));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const s = STEPS[step];

  return (
    <section ref={ref} className="relative h-[400vh]" aria-label="How an order works">
      {/* Stage sticks just under the floating header (76px). */}
      <div className="sticky top-[76px] flex h-[calc(100svh-76px)] items-center overflow-hidden">
        <div className="mx-auto grid w-full max-w-[1320px] items-center gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_1fr]">
          <div className="order-2 lg:order-1">
            <p className="t-eyebrow">How it works · {String(step + 1).padStart(2, "0")} / {String(STEPS.length).padStart(2, "0")}</p>

            <div className="relative mt-4 min-h-[190px] sm:min-h-[220px]">
              <h2 key={s.title} className="t-display text-[clamp(48px,7vw,104px)]" style={{ animation: "rise .6s var(--ease-out-expo) both" }}>
                {s.title.split(" ")[0]}{" "}
                <span className="t-serif font-normal tracking-[-0.03em] text-pepper">{s.title.split(" ").slice(1).join(" ")}</span>
              </h2>
              <p key={s.body} className="mt-5 max-w-[460px] text-[17px] leading-relaxed text-ink-3" style={{ animation: "rise .6s var(--ease-out-expo) 80ms both" }}>
                {s.body}
              </p>
            </div>

            <ol className="mt-8 grid max-w-[460px] grid-cols-4 gap-2" aria-hidden>
              {STEPS.map((x, i) => {
                const fill = Math.min(1, Math.max(0, progress * STEPS.length - i));
                return (
                  <li key={x.label}>
                    <div className="h-1 overflow-hidden rounded-full bg-paper-3">
                      <div className="h-full rounded-full bg-pepper" style={{ width: `${fill * 100}%` }} />
                    </div>
                    <p className={cn("mt-2 font-mono text-[10.5px] uppercase tracking-[0.08em] transition-colors", i <= step ? "text-ink" : "text-mute-2")}>
                      {x.title.replace(".", "")}
                    </p>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="relative order-1 grid place-items-center lg:order-2">
            <div className="absolute size-[min(520px,90vw)] rounded-full bg-pepper" aria-hidden>
              <div className="grain absolute inset-0 rounded-full" />
            </div>
            <div className="relative scale-[.82] sm:scale-100 lg:scale-110">
              <Ticket current={step} />
            </div>
            <div
              className={cn(
                "absolute -bottom-4 left-0 w-[150px] transition-all duration-700 sm:w-[190px] lg:-left-[4%]",
                // rider faces right: enters from the left, leaves to the right
                step === 2 ? "translate-x-0 opacity-100" : step < 2 ? "-translate-x-24 opacity-0" : "translate-x-24 opacity-0",
              )}
              aria-hidden
            >
              <DeliveryBike streaks />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
