"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { useSearchQuery, type SearchSort } from "@/features/discovery/discoveryApi";
import { useDeliveryArea } from "@/features/discovery/useDeliveryArea";
import { useListRestaurantsQuery } from "@/features/restaurants/restaurantsApi";
import { useRecentSearches } from "@/lib/useRecentSearches";
import { naira } from "@/lib/format";
import { cn } from "@/lib/utils/cn";
import { Icon } from "@/components/ds/Icon";
import { Empty } from "@/components/ds/Feedback";
import { Notice } from "@/components/ds/Form";
import { Pagination } from "@/components/ds/Layout";
import { Cover } from "@/components/discovery/Cover";
import { RestaurantCard, RestaurantCardSkeleton } from "@/components/discovery/RestaurantCard";

const SORTS: { id: SearchSort; label: string }[] = [
  { id: "recommended", label: "Recommended" },
  { id: "fastest", label: "Fastest" },
  { id: "rating", label: "Top rated" },
  { id: "price", label: "Cheapest" },
  { id: "delivery_fee", label: "Lowest delivery fee" },
];

const CRAVINGS = ["Jollof rice", "Suya", "Shawarma", "Pounded yam", "Small chops", "Pizza", "Pepper soup", "Chicken"];

export function SearchView() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { add } = useRecentSearches();
  const q = params.get("q") ?? "";
  const [input, setInput] = useState(q);
  const sort = (params.get("sort") as SearchSort) || "recommended";
  const openNow = params.get("openNow") === "1";
  const minRating = params.get("minRating") ? Number(params.get("minRating")) : undefined;
  const maxPrice = params.get("maxPrice") ? Number(params.get("maxPrice")) : undefined;
  const maxDeliveryFee = params.get("maxDeliveryFee") ? Number(params.get("maxDeliveryFee")) : undefined;
  const page = Number(params.get("page") ?? 1);
  const [tab, setTab] = useState<"all" | "places" | "dishes">("all");

  const [inputFor, setInputFor] = useState(q);
  if (inputFor !== q) {
    setInputFor(q);
    setInput(q);
  }

  const setParam = (patch: Record<string, string | number | boolean | undefined | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined || v === null || v === false || v === "") next.delete(k);
      else next.set(k, v === true ? "1" : String(v));
    }
    if (!("page" in patch)) next.delete("page");
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };

  const { state, zoneId, isChecking } = useDeliveryArea();
  const { data, isFetching, isError } = useSearchQuery(
    { q, zoneId, sort, openNow: openNow || undefined, minRating, maxPrice, maxDeliveryFee, page, limit: 24 },
    { skip: isChecking || q.trim().length < 2 },
  );
  // Fallback when the search service can't be reached: filter the plain catalogue.
  const catalogue = useListRestaurantsQuery(undefined, { skip: !isError });
  const fallback = useMemo(() => {
    const t = q.toLowerCase();
    return (catalogue.data ?? []).filter((r) => (!state || r.state === state) && `${r.name} ${r.cuisine ?? ""} ${r.address}`.toLowerCase().includes(t) && (!openNow || r.isOpen));
  }, [catalogue.data, q, openNow, state]);

  const places = useMemo(() => (isError ? fallback : data?.results.restaurants ?? []), [isError, fallback, data]);
  const meals = isError ? [] : data?.results.meals ?? [];
  const nameOf = useMemo(() => new Map(places.map((p) => [p.id, p.name])), [places]);

  const submit = (v: string) => {
    if (v.trim().length >= 2) add(v.trim());
    setParam({ q: v.trim() });
  };

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(input);
        }}
        className="relative"
      >
        <Icon name="search" size={30} className="absolute left-0 top-1/2 -translate-y-1/2 text-mute-2" />
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          autoFocus={!q}
          placeholder="Search kitchens and dishes"
          className="t-display w-full border-b-2 border-ink bg-transparent py-4 pl-12 text-[clamp(32px,5vw,64px)] outline-none placeholder:text-paper-3"
        />
      </form>

      {data?.expandedTerms && data.expandedTerms.length > 1 && (
        <p className="mt-3 text-[13px] text-mute">Also matching: {data.expandedTerms.filter((t) => t.toLowerCase() !== q.toLowerCase()).join(", ")}</p>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <div className="segmented">
          {(["all", "places", "dishes"] as const).map((t) => (
            <button key={t} data-active={tab === t || undefined} onClick={() => setTab(t)}>
              {t === "all" ? "All" : t === "places" ? `Places${places.length ? ` (${places.length})` : ""}` : `Dishes${meals.length ? ` (${meals.length})` : ""}`}
            </button>
          ))}
        </div>
        <span className="mx-1 hidden h-6 w-px bg-paper-3 sm:block" />
        <button className="chip" data-active={openNow || undefined} onClick={() => setParam({ openNow: !openNow })}><span className="size-1.5 rounded-full bg-leaf" /> Open now</button>
        <button className="chip" data-active={minRating === 4 || undefined} onClick={() => setParam({ minRating: minRating === 4 ? undefined : 4 })}><Icon name="star" size={13} filled /> 4.0+</button>
        <button className="chip" data-active={maxDeliveryFee === 0 || undefined} onClick={() => setParam({ maxDeliveryFee: maxDeliveryFee === 0 ? undefined : 0 })}><Icon name="bike" size={13} /> Free delivery</button>
        <select className="chip !pr-8" value={maxPrice ?? ""} onChange={(e) => setParam({ maxPrice: e.target.value || undefined })}>
          <option value="">Any dish price</option>
          <option value="2000">Dishes under ₦2,000</option>
          <option value="5000">Dishes under ₦5,000</option>
          <option value="10000">Dishes under ₦10,000</option>
        </select>
        <select className="chip ml-auto !pr-8" value={sort} onChange={(e) => setParam({ sort: e.target.value === "recommended" ? undefined : e.target.value })}>
          {SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
      </div>

      <div className="mt-10">
        {q.trim().length < 2 ? (
          <div>
            <p className="t-eyebrow mb-4">Try a craving</p>
            <div className="flex flex-wrap gap-2">
              {CRAVINGS.map((c) => <button key={c} className="chip !h-11 !px-5 !text-[15px]" onClick={() => { setInput(c); submit(c); }}>{c}</button>)}
            </div>
          </div>
        ) : isFetching && !data ? (
          <div className="grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <RestaurantCardSkeleton key={i} />)}</div>
        ) : (
          <div className={cn("space-y-14 transition-opacity", isFetching && "opacity-60")}>
            {isError && <Notice tone="warn" title="Search is offline">Showing kitchens whose name or cuisine matches instead. Dish results need the search service.</Notice>}

            {tab !== "dishes" && places.length > 0 && (
              <section>
                <h2 className="mb-5 text-[26px]">Places</h2>
                <div className="grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
                  {(tab === "all" ? places.slice(0, 6) : places).map((r, i) => <RestaurantCard key={r.id} restaurant={r} index={i} />)}
                </div>
                {tab === "all" && places.length > 6 && <button className="btn btn-ghost mt-6" onClick={() => setTab("places")}>All {places.length} places</button>}
              </section>
            )}

            {tab !== "places" && meals.length > 0 && (
              <section>
                <h2 className="mb-5 text-[26px]">Dishes</h2>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {(tab === "all" ? meals.slice(0, 9) : meals).map((m) => {
                    const price = m.discountPrice ? Number(m.discountPrice) : Number(m.price);
                    return (
                      <Link key={m.id} href={`/vendors/restaurants/${m.restaurantId}`} className="panel lift flex items-center gap-4 p-3">
                        <Cover src={m.imageUrl} name={m.name} className="size-20 shrink-0" rounded="rounded-[14px]" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold">{m.name}</p>
                          <p className="truncate text-[13px] text-mute">{nameOf.get(m.restaurantId) ?? m.category ?? "Dish"}</p>
                          <p className="t-num mt-1 text-[14px] font-semibold">
                            {naira(price)} {m.discountPrice && <s className="ml-1 text-[12px] font-normal text-mute-2">{naira(Number(m.price))}</s>}
                          </p>
                        </div>
                        {m.stockStatus && m.stockStatus !== "in_stock" && <span className="text-[11.5px] font-semibold text-pepper">{m.stockStatus.replace(/_/g, " ")}</span>}
                      </Link>
                    );
                  })}
                </div>
                {tab === "all" && meals.length > 9 && <button className="btn btn-ghost mt-6" onClick={() => setTab("dishes")}>All {meals.length} dishes</button>}
              </section>
            )}

            {places.length === 0 && meals.length === 0 && (
              <Empty
                icon="search"
                title={`Nothing for “${q}”`}
                body="Check the spelling, loosen a filter, or try something broader."
                action={data?.suggestions?.length ? (
                  <div className="flex flex-wrap justify-center gap-2">{data.suggestions.map((s) => <button key={s} className="chip" onClick={() => { setInput(s); submit(s); }}>{s}</button>)}</div>
                ) : undefined}
              />
            )}

            {data && data.pagination.totalPages > 1 && <Pagination page={page} totalPages={data.pagination.totalPages} onChange={(p) => setParam({ page: p })} />}
          </div>
        )}
      </div>
    </div>
  );
}
