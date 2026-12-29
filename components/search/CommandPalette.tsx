"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLazySearchQuery } from "@/features/discovery/discoveryApi";
import { useDeliveryArea } from "@/features/discovery/useDeliveryArea";
import { useListRestaurantsQuery } from "@/features/restaurants/restaurantsApi";
import { useRecentSearches } from "@/lib/useRecentSearches";
import { naira } from "@/lib/format";
import { cn } from "@/lib/utils/cn";
import { Icon, type IconName } from "@/components/ds/Icon";
import { Spinner } from "@/components/ds/Feedback";

export const OPEN_SEARCH_EVENT = "tt:open-search";
export function openSearch(q?: string) {
  window.dispatchEvent(new CustomEvent(OPEN_SEARCH_EVENT, { detail: q }));
}

const CRAVINGS = ["Jollof rice", "Suya", "Egusi", "Shawarma", "Pounded yam", "Small chops", "Zobo", "Asun"];

const JUMPS: { label: string; href: string; icon: IconName }[] = [
  { label: "My orders", href: "/orders", icon: "receipt" },
  { label: "Wallet", href: "/wallet", icon: "wallet" },
  { label: "Saved addresses", href: "/addresses", icon: "pin" },
  { label: "Offers & deals", href: "/offers", icon: "tag" },
  { label: "Account security", href: "/profile/security", icon: "shield" },
];

type Row =
  | { kind: "restaurant"; id: string; title: string; sub: string; href: string }
  | { kind: "meal"; id: string; title: string; sub: string; href: string; price: number }
  | { kind: "query"; id: string; title: string; href: string }
  | { kind: "jump"; id: string; title: string; href: string; icon: IconName };

/** Portals (vendor/rider/admin) have their own nav — no customer palette there. */
const HIDDEN_ON = [/^\/vendor(\/|$)/, /^\/rider(\/|$)/, /^\/admin(\/|$)/];

export function CommandPalette() {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const { recent, add, clear } = useRecentSearches();
  const hidden = HIDDEN_ON.some((r) => r.test(pathname));

  const [runSearch, { data, isFetching, isError }] = useLazySearchQuery();
  // Fallback for mock mode / search outages: plain name match over the catalogue.
  const { delivers, searchArgs } = useDeliveryArea();
  const { zoneId, lat, lng } = searchArgs;
  const { data: allStores = [] } = useListRestaurantsQuery(undefined, { skip: !open || !isError });
  const catalogue = useMemo(() => allStores.filter(delivers), [allStores, delivers]);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 180);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    if (open && debounced.length >= 2) void runSearch({ q: debounced, zoneId, lat, lng, limit: 6 });
  }, [debounced, open, runSearch, zoneId, lat, lng]);

  const close = useCallback(() => {
    setOpen(false);
    setQ("");
    setActive(0);
  }, []);

  useEffect(() => {
    if (hidden) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "/" && !typing) {
        e.preventDefault();
        setOpen(true);
      }
    };
    const onOpen = (e: Event) => {
      const detail = (e as CustomEvent<string | undefined>).detail;
      if (detail) setQ(detail);
      setOpen(true);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_SEARCH_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_SEARCH_EVENT, onOpen);
    };
  }, [hidden]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    setTimeout(() => inputRef.current?.focus(), 30);
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const rows: Row[] = useMemo(() => {
    const term = debounced.toLowerCase();
    if (term.length < 2) {
      return [
        ...recent.slice(0, 4).map((r) => ({ kind: "query" as const, id: `r-${r}`, title: r, href: `/search?q=${encodeURIComponent(r)}` })),
        ...JUMPS.map((j) => ({ kind: "jump" as const, id: j.href, title: j.label, href: j.href, icon: j.icon })),
      ];
    }
    const out: Row[] = [];
    if (data && !isError) {
      for (const r of data.results.restaurants.slice(0, 5)) {
        out.push({
          kind: "restaurant",
          id: r.id,
          title: r.name,
          sub: [r.cuisine, `${r.effectivePrepTime} min`, r.rating ? `★ ${Number(r.rating).toFixed(1)}` : null].filter(Boolean).join(", "),
          href: `/vendors/restaurants/${r.id}`,
        });
      }
      for (const m of data.results.meals.slice(0, 5)) {
        out.push({ kind: "meal", id: m.id, title: m.name, sub: m.category ?? "Meal", price: Number(m.price), href: `/vendors/restaurants/${m.restaurantId}` });
      }
    } else if (isError) {
      for (const r of catalogue.filter((r) => `${r.name} ${r.cuisine ?? ""}`.toLowerCase().includes(term)).slice(0, 6)) {
        out.push({ kind: "restaurant", id: r.id, title: r.name, sub: r.cuisine ?? r.address, href: `/vendors/restaurants/${r.id}` });
      }
    }
    out.push({ kind: "query", id: "all", title: `See all results for “${debounced}”`, href: `/search?q=${encodeURIComponent(debounced)}` });
    return out;
  }, [debounced, data, isError, catalogue, recent]);

  const [activeFor, setActiveFor] = useState(debounced);
  if (activeFor !== debounced) {
    setActiveFor(debounced);
    setActive(0);
  }

  const go = (row: Row) => {
    if (debounced.length >= 2) add(debounced);
    else if (row.kind === "query") add(row.title);
    close();
    router.push(row.href);
  };

  if (!open || hidden || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[95]" role="dialog" aria-modal="true" aria-label="Search TummyTime">
      <div className="absolute inset-0 bg-ink/50 backdrop-blur-[4px]" style={{ animation: "fade .2s ease both" }} onClick={close} />
      <div className="relative mx-auto mt-[8vh] w-[min(680px,calc(100%-24px))]" style={{ animation: "rise .45s var(--ease-out-expo) both" }}>
        <div className="overflow-hidden rounded-[24px] bg-chalk shadow-[var(--shadow-3)]">
          <div className="flex items-center gap-3 border-b hairline px-5">
            <Icon name="search" size={20} className="text-mute" />
            <input
              ref={inputRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") close();
                else if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActive((a) => Math.min(rows.length - 1, a + 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActive((a) => Math.max(0, a - 1));
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  const row = rows[active];
                  if (row) go(row);
                }
              }}
              placeholder="Search jollof, suya, a kitchen near you…"
              className="h-16 flex-1 bg-transparent text-[17px] outline-none placeholder:text-mute-2"
            />
            {isFetching ? <Spinner size={18} className="text-mute" /> : <span className="kbd">esc</span>}
          </div>

          {debounced.length < 2 && (
            <div className="border-b hairline px-5 py-4">
              <p className="t-eyebrow mb-3">What are you craving?</p>
              <div className="flex flex-wrap gap-2">
                {CRAVINGS.map((c) => (
                  <button key={c} className="chip" onClick={() => setQ(c)}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}

          <ul className="max-h-[52vh] overflow-y-auto p-2" role="listbox">
            {debounced.length < 2 && recent.length > 0 && (
              <li className="flex items-center justify-between px-3 pb-1 pt-2">
                <span className="t-eyebrow">Recent</span>
                <button className="text-[12px] font-semibold text-mute hover:text-ink" onClick={clear}>
                  Clear
                </button>
              </li>
            )}
            {rows.map((row, i) => {
              const isActive = i === active;
              const icon: IconName =
                row.kind === "restaurant" ? "store" : row.kind === "meal" ? "utensils" : row.kind === "jump" ? row.icon : debounced.length < 2 ? "history" : "search";
              const firstJump = row.kind === "jump" && rows[i - 1]?.kind !== "jump";
              const firstMeal = row.kind === "meal" && rows[i - 1]?.kind !== "meal";
              const firstRest = row.kind === "restaurant" && i === 0;
              return (
                <li key={row.id} role="option" aria-selected={isActive}>
                  {(firstJump || firstMeal || firstRest) && (
                    <p className="t-eyebrow px-3 pb-1 pt-3">{firstJump ? "Jump to" : firstMeal ? "Meals" : "Kitchens"}</p>
                  )}
                  <button
                    onMouseEnter={() => setActive(i)}
                    onClick={() => go(row)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-[14px] px-3 py-2.5 text-left transition-colors",
                      isActive ? "bg-ink text-paper" : "hover:bg-paper",
                    )}
                  >
                    <span className={cn("grid size-9 shrink-0 place-items-center rounded-[10px]", isActive ? "bg-paper/10" : "bg-paper-2")}>
                      <Icon name={icon} size={17} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14.5px] font-semibold">{row.title}</span>
                      {"sub" in row && row.sub && (
                        <span className={cn("block truncate text-[12.5px]", isActive ? "text-paper/60" : "text-mute")}>{row.sub}</span>
                      )}
                    </span>
                    {row.kind === "meal" && <span className="t-num text-[13px] font-semibold">{naira(row.price)}</span>}
                    {isActive && <Icon name="arrowRight" size={16} />}
                  </button>
                </li>
              );
            })}
            {debounced.length >= 2 && !isFetching && data && rows.length === 1 && data.suggestions.length > 0 && (
              <li className="px-3 py-4">
                <p className="mb-3 text-[14px] text-mute">Nothing matched. People nearby are ordering:</p>
                <div className="flex flex-wrap gap-2">
                  {data.suggestions.map((s) => (
                    <button key={s} className="chip" onClick={() => setQ(s)}>
                      {s}
                    </button>
                  ))}
                </div>
              </li>
            )}
          </ul>

          <div className="flex items-center gap-4 border-t hairline bg-paper/60 px-5 py-2.5 text-[12px] text-mute">
            <span className="flex items-center gap-1.5"><span className="kbd">↑</span><span className="kbd">↓</span> navigate</span>
            <span className="flex items-center gap-1.5"><span className="kbd">↵</span> open</span>
            <span className="ml-auto hidden sm:inline">Typos are fine: “jolof” finds jollof.</span>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
