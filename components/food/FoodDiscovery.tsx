"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useDeliveryArea } from "@/features/discovery/useDeliveryArea";
import { useDiscoverFoodQuery } from "@/features/food/foodApi";
import type { FoodListing } from "@/features/food/types";
import { useCart } from "@/lib/CartContext";
import { naira } from "@/lib/format";
import { getErrorMessage } from "@/lib/utils/apiError";
import { cn } from "@/lib/utils/cn";
import { Icon } from "@/components/ds/Icon";
import { Empty, ErrorState } from "@/components/ds/Feedback";
import { useToast } from "@/components/ds/Toast";
import { Cover } from "@/components/discovery/Cover";

const PRICE_BANDS = [
  { id: "all", label: "Any price", test: () => true },
  { id: "u2", label: "Under ₦2k", test: (p: number) => p < 2000 },
  { id: "2-5", label: "₦2k–5k", test: (p: number) => p >= 2000 && p <= 5000 },
  { id: "o5", label: "₦5k+", test: (p: number) => p > 5000 },
] as const;

type Sort = "relevance" | "price-asc" | "price-desc" | "new";

function effectivePrice(l: FoodListing) {
  const d = l.item.discountPrice != null ? Number(l.item.discountPrice) : NaN;
  return Number.isFinite(d) && d > 0 && d < Number(l.item.price) ? d : Number(l.item.price);
}

function DishCard({ l, featured = false }: { l: FoodListing; featured?: boolean }) {
  const { cart, addItem } = useCart();
  const toast = useToast();
  const price = effectivePrice(l);
  const was = Number(l.item.price);
  const open = l.restaurant.isOpen && l.item.available;
  const inBag = cart.entries.find((e) => (e.item.baseId ?? e.item.id) === l.item.id)?.qty ?? 0;

  return (
    <article className={cn("group relative flex flex-col", featured && "sm:col-span-2 sm:row-span-2")}>
      <Link href={`/vendors/restaurants/${l.restaurant.id}`} className="block">
        <Cover src={l.item.imageUrl} name={l.item.name} dim={!open} className={cn("w-full", featured ? "aspect-[4/3] sm:aspect-auto sm:h-[calc(100%-0px)] sm:min-h-[420px]" : "aspect-square")} rounded="rounded-[22px]">
          {price < was && <span className="absolute left-3 top-3 rounded-full bg-pepper px-2.5 py-1 text-[11.5px] font-bold text-paper">−{Math.round((1 - price / was) * 100)}%</span>}
          {!open && <span className="absolute inset-x-3 bottom-3 rounded-full bg-ink/85 px-3 py-1.5 text-center text-[12px] font-semibold text-paper backdrop-blur">{l.restaurant.isOpen ? "Sold out" : "Kitchen closed"}</span>}
        </Cover>
      </Link>
      <div className="mt-3 flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 className={cn("font-display font-bold leading-tight", featured ? "text-[26px]" : "text-[16.5px]")}>{l.item.name}</h3>
          <Link href={`/vendors/restaurants/${l.restaurant.id}`} className="mt-0.5 block truncate text-[13px] text-mute hover:text-ink">
            {l.restaurant.name}
          </Link>
          <p className="mt-1.5 flex items-baseline gap-2">
            <span className="t-num text-[15px] font-semibold">{naira(price)}</span>
            {price < was && <s className="t-num text-[12.5px] text-mute-2">{naira(was)}</s>}
          </p>
        </div>
        <button
          disabled={!open}
          aria-label={`Add ${l.item.name}`}
          onClick={() => {
            const switching = cart.restaurantId && cart.restaurantId !== l.restaurant.id;
            addItem(l.restaurant.id, l.restaurant.name, { ...l.item, price }, 1);
            toast.success(`${l.item.name}`, switching ? "Started a new bag. One kitchen per order." : "Added to your bag");
          }}
          className={cn(
            "relative grid size-10 shrink-0 place-items-center rounded-full transition-all active:scale-90 disabled:opacity-30",
            inBag ? "bg-pepper text-paper" : "bg-ink text-paper hover:bg-pepper",
          )}
        >
          {inBag ? <span className="t-num text-[13px] font-bold">{inBag}</span> : <Icon name="plus" size={18} />}
        </button>
      </div>
    </article>
  );
}

export function FoodDiscovery() {
  const { state, delivers, isChecking } = useDeliveryArea();
  const { data: dishes, isLoading: loadingDishes, isError, error, refetch } = useDiscoverFoodQuery(state, { skip: isChecking });
  const isLoading = isChecking || loadingDishes;
  const data = useMemo(() => dishes?.filter((l) => delivers(l.restaurant)), [dishes, delivers]);
  const [q, setQ] = useState("");
  const [cuisine, setCuisine] = useState<string>("all");
  const [band, setBand] = useState<(typeof PRICE_BANDS)[number]["id"]>("all");
  const [openOnly, setOpenOnly] = useState(false);
  const [sort, setSort] = useState<Sort>("relevance");

  const cuisines = useMemo(() => {
    const m = new Map<string, number>();
    (data ?? []).forEach((l) => l.restaurant.cuisine && m.set(l.restaurant.cuisine, (m.get(l.restaurant.cuisine) ?? 0) + 1));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
  }, [data]);

  const list = useMemo(() => {
    const test = PRICE_BANDS.find((b) => b.id === band)!.test;
    const needle = q.trim().toLowerCase();
    const out = (data ?? []).filter(
      (l) =>
        (cuisine === "all" || l.restaurant.cuisine === cuisine) &&
        test(effectivePrice(l)) &&
        (!openOnly || (l.restaurant.isOpen && l.item.available)) &&
        (!needle || `${l.item.name} ${l.item.description ?? ""} ${l.restaurant.name} ${l.item.category ?? ""}`.toLowerCase().includes(needle)),
    );
    if (sort === "price-asc") out.sort((a, b) => effectivePrice(a) - effectivePrice(b));
    if (sort === "price-desc") out.sort((a, b) => effectivePrice(b) - effectivePrice(a));
    if (sort === "new") out.sort((a, b) => (b.item.createdAt ?? "").localeCompare(a.item.createdAt ?? ""));
    if (sort === "relevance") out.sort((a, b) => Number(b.restaurant.isOpen && b.item.available) - Number(a.restaurant.isOpen && a.item.available));
    return out;
  }, [data, q, cuisine, band, openOnly, sort]);

  const deals = useMemo(() => (data ?? []).filter((l) => effectivePrice(l) < Number(l.item.price)).slice(0, 8), [data]);

  return (
    <div>
      <header className="grid items-end gap-6 lg:grid-cols-[1fr_auto]">
        <div>
          <h1 className="t-display text-[clamp(48px,8vw,112px)]">
            What are you <span className="t-serif text-pepper">craving</span>?
          </h1>
        </div>
        {data && <p className="t-num text-[13px] text-mute">{data.length} dishes from {new Set(data.map((d) => d.restaurant.id)).size} kitchens</p>}
      </header>

      <div className="sticky top-[68px] z-20 -mx-4 mt-8 border-y hairline bg-paper/90 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <div className="input-group min-w-[220px] flex-1 sm:max-w-sm">
            <span className="input-adorn"><Icon name="search" size={16} /></span>
            <input className="input" placeholder="Jollof, suya, small chops…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="segmented">
            {PRICE_BANDS.map((b) => (
              <button key={b.id} data-active={band === b.id || undefined} onClick={() => setBand(b.id)}>{b.label}</button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-[13.5px] font-semibold">
            <input type="checkbox" className="switch" checked={openOnly} onChange={(e) => setOpenOnly(e.target.checked)} /> Available now
          </label>
          <select className="input !h-10 !w-auto !py-0 text-[13.5px]" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="relevance">Recommended</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
            <option value="new">Newest</option>
          </select>
        </div>
        {cuisines.length > 1 && (
          <div className="scroll-x mt-3 flex gap-2">
            <button className="chip" data-active={cuisine === "all" || undefined} onClick={() => setCuisine("all")}>All cuisines</button>
            {cuisines.map((c) => (
              <button key={c} className="chip" data-active={cuisine === c || undefined} onClick={() => setCuisine(c)}>{c}</button>
            ))}
          </div>
        )}
      </div>

      {isError ? (
        <div className="mt-10"><ErrorState message={getErrorMessage(error as never)} onRetry={refetch} /></div>
      ) : isLoading ? (
        <div className="mt-10 grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i}><div className="skel aspect-square rounded-[22px]" /><div className="skel mt-3 h-4 w-3/4" /><div className="skel mt-2 h-3 w-1/2" /></div>
          ))}
        </div>
      ) : (
        <>
          {deals.length > 0 && !q && cuisine === "all" && band === "all" && (
            <section className="mt-10">
              <div className="mb-4 flex items-baseline justify-between">
                <h2 className="text-[28px]">On offer <span className="t-serif text-pepper">today</span></h2>
                <Link href="/offers" className="t-link text-[14px]">All offers</Link>
              </div>
              <div className="scroll-x flex gap-5 pb-2">
                {deals.map((l) => <div key={`${l.restaurant.id}-${l.item.id}`} className="w-[200px] shrink-0"><DishCard l={l} /></div>)}
              </div>
            </section>
          )}
          <section className="mt-10">
            {list.length === 0 ? (
              <Empty
                icon="utensils"
                title={data?.length ? "Nothing matches that" : state ? `No dishes in ${state} yet` : "No dishes listed yet"}
                body={data?.length ? "Loosen a filter or try another craving." : "As kitchens publish menus, every dish shows up here."}
                action={data?.length ? <button className="btn btn-ghost" onClick={() => { setQ(""); setCuisine("all"); setBand("all"); setOpenOnly(false); }}>Clear filters</button> : undefined}
              />
            ) : (
              <div className="grid grid-flow-dense grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-3 lg:grid-cols-4">
                {list.map((l, i) => (
                  <DishCard key={`${l.restaurant.id}-${l.item.id}`} l={l} featured={i === 0 && !q && list.length > 6} />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
