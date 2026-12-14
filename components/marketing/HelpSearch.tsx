"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { cn } from "@/lib/utils/cn";
import { Icon } from "@/components/ds/Icon";
import { Empty } from "@/components/ds/Feedback";

export function HelpSearch({ faqs }: { faqs: { cat: string; q: string; a: string }[] }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const [open, setOpen] = useState<string | null>(faqs[0]?.q ?? null);
  const cats = ["All", ...new Set(faqs.map((f) => f.cat))];
  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    return faqs.filter((f) => (cat === "All" || f.cat === cat) && (!n || `${f.q} ${f.a}`.toLowerCase().includes(n)));
  }, [faqs, q, cat]);

  return (
    <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_320px]">
      <div>
        <div className="input-group">
          <span className="input-adorn"><Icon name="search" size={18} /></span>
          <input className="input !h-14 text-[17px]" placeholder="Search refunds, PIN, cashback…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="scroll-x mt-4 flex gap-2">
          {cats.map((c) => <button key={c} className="chip" data-active={cat === c || undefined} onClick={() => setCat(c)}>{c}</button>)}
        </div>
        <div className="mt-8 border-t hairline">
          {list.length === 0 ? (
            <Empty compact icon="help" title="No answer for that yet" body="Try different words, or check your order page." />
          ) : (
            list.map((f) => {
              const isOpen = open === f.q;
              return (
                <div key={f.q} className="border-b hairline">
                  <button className="flex w-full items-center gap-4 py-5 text-left" onClick={() => setOpen(isOpen ? null : f.q)}>
                    <span className="t-eyebrow w-20 shrink-0">{f.cat}</span>
                    <span className="flex-1 font-display text-[19px] font-bold">{f.q}</span>
                    <Icon name="plus" size={18} className={cn("transition-transform duration-300", isOpen && "rotate-45")} />
                  </button>
                  <div className={cn("grid transition-all duration-300", isOpen ? "grid-rows-[1fr] pb-5" : "grid-rows-[0fr]")}>
                    <p className="min-h-0 overflow-hidden pl-24 pr-8 text-[15.5px] leading-relaxed text-mute">{f.a}</p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
      <aside className="space-y-3">
        {[
          { href: "/orders", icon: "receipt" as const, t: "Your orders", b: "Track, cancel, review" },
          { href: "/wallet", icon: "wallet" as const, t: "Wallet & refunds", b: "Balance and activity" },
          { href: "/profile/security", icon: "shield" as const, t: "Account security", b: "Devices and sign-in" },
        ].map((l) => (
          <Link key={l.href} href={l.href} className="panel lift flex items-center gap-4 p-4">
            <span className="grid size-11 place-items-center rounded-[14px] bg-paper-2"><Icon name={l.icon} size={18} /></span>
            <span className="flex-1"><span className="block font-semibold">{l.t}</span><span className="text-[13px] text-mute">{l.b}</span></span>
            <Icon name="chevronRight" size={16} className="text-mute-2" />
          </Link>
        ))}
      </aside>
    </div>
  );
}
