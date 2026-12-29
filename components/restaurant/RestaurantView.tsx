"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { useCart } from "@/lib/CartContext";
import { useFavorites } from "@/lib/useFavorites";
import { useDeliveryArea } from "@/features/discovery/useDeliveryArea";
import { useGetMenuQuery, useGetRestaurantQuery } from "@/features/restaurants/restaurantsApi";
import { useGetMenuDetailsQuery } from "@/features/discovery/discoveryApi";
import type { MenuItem } from "@/features/restaurants/types";
import { storePin } from "@/lib/deliveryFee";
import { naira } from "@/lib/format";
import { getErrorMessage } from "@/lib/utils/apiError";
import { cn } from "@/lib/utils/cn";
import { Icon } from "@/components/ds/Icon";
import { Empty, ErrorState, Stamp } from "@/components/ds/Feedback";
import { Notice } from "@/components/ds/Form";
import { useToast } from "@/components/ds/Toast";
import { Cover } from "@/components/discovery/Cover";
import { ItemSheet } from "./ItemSheet";
import { ReviewsPanel } from "./ReviewsPanel";

const Map = dynamic(() => import("@/components/maps/Map").then((m) => m.Map), { ssr: false, loading: () => <div className="skel h-[220px]" /> });

function slug(s: string) {
  return `cat-${s.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
}

export function RestaurantView({ restaurantId }: { restaurantId: string }) {
  const toast = useToast();
  const { data: r, isLoading, isError, error, refetch } = useGetRestaurantQuery(restaurantId);
  const { data: menu = [], isLoading: menuLoading } = useGetMenuQuery(restaurantId);
  const { data: details } = useGetMenuDetailsQuery(restaurantId);
  const area = useDeliveryArea();
  const { cart, addItem, updateNote } = useCart();
  const { isFavorite, toggle } = useFavorites();
  const [q, setQ] = useState("");
  const [active, setActive] = useState<string | null>(null);
  const [open, setOpen] = useState<MenuItem | null>(null);
  const [tab, setTab] = useState<"menu" | "reviews" | "info">("menu");
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});

  // Prefer the nested v1 menu (variants/extras/discounts, hides out-of-stock if the vendor asked).
  const items: MenuItem[] = useMemo(() => (details?.menu?.length ? (details.menu as MenuItem[]) : menu), [details, menu]);
  const detailById = useMemo(() => new globalThis.Map((details?.menu ?? []).map((d) => [d.id, d])), [details]);

  const grouped = useMemo(() => {
    const term = q.trim().toLowerCase();
    const g = new globalThis.Map<string, MenuItem[]>();
    for (const it of items) {
      if (term && !`${it.name} ${it.description ?? ""}`.toLowerCase().includes(term)) continue;
      const c = it.category || "Menu";
      g.set(c, [...(g.get(c) ?? []), it]);
    }
    return [...g.entries()];
  }, [items, q]);

  useEffect(() => {
    if (tab !== "menu") return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.getAttribute("data-cat"));
      },
      { rootMargin: "-140px 0px -65% 0px" },
    );
    Object.values(sectionRefs.current).forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, [grouped, tab]);

  if (isLoading) {
    return (
      <div>
        <div className="skel aspect-[21/8] w-full rounded-[28px]" />
        <div className="skel mt-6 h-10 w-1/2" />
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skel h-32" />
          ))}
        </div>
      </div>
    );
  }
  if (isError || !r) return <ErrorState title="We couldn’t open this kitchen" message={getErrorMessage(error)} onRetry={refetch} />;

  const isOpen = r.isOpen && (!r.storeStatus || r.storeStatus === "OPEN");
  const cantDeliver = !area.delivers(r);
  const km = area.distanceKm(r);
  const tooFar = area.isTooFar(r) && km !== null && !!area.pricing;
  const fee = area.feeFor(r);
  const fav = isFavorite(r.id);
  const inCart = cart.restaurantId === r.id ? cart.entries : [];
  const cartQty = (id: string) => inCart.filter((e) => (e.item.baseId ?? e.item.id) === id).reduce((s, e) => s + e.qty, 0);
  const subtotal = inCart.reduce((s, e) => s + Number(e.item.price) * e.qty, 0);
  const prep = details?.effectivePrepTime;
  const rating = r.rating != null ? Number(r.rating) : null;
  const pin = storePin(r);
  const lat = pin?.lat ?? null;
  const lng = pin?.lng ?? null;

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: r.name, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.show("Link copied");
      }
    } catch {
      /* user dismissed share sheet */
    }
  };

  const jump = (cat: string) => {
    const el = sectionRefs.current[cat];
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 150, behavior: "smooth" });
  };

  return (
    <div>
      {/* Hero */}
      <Cover src={r.coverImageUrl ?? r.imageUrl} name={r.name} className="aspect-[4/3] w-full sm:aspect-[21/8]" rounded="rounded-[28px]" dim={!isOpen}>
        <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/20 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-4 p-5 text-paper sm:flex-row sm:items-end sm:justify-between sm:p-8">
          <div style={{ animation: "rise .8s var(--ease-out-expo) both" }}>
            <div className="flex flex-wrap gap-2">
              {isOpen ? <Stamp tone="leaf" live className="bg-ink/50 !text-[#7fe0a8] backdrop-blur">Open now</Stamp> : <Stamp tone="pepper" className="bg-ink/50 backdrop-blur">Closed</Stamp>}
              {r.cuisine && r.cuisine !== "General" && <span className="stamp bg-ink/40 backdrop-blur">{r.cuisine}</span>}
            </div>
            <h1 className="t-display mt-4 text-[clamp(44px,7vw,96px)]">{r.name}</h1>
            <p className="mt-2 flex items-center gap-1.5 text-[14px] text-paper/75">
              <Icon name="pin" size={15} /> {r.address}
            </p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => toggle(r.id)} className={cn("btn btn-icon", fav ? "bg-pepper text-white" : "bg-paper/15 text-paper backdrop-blur hover:bg-paper/25")} aria-pressed={fav} aria-label="Favourite">
              <Icon name="heart" size={18} filled={fav} />
            </button>
            <button onClick={share} className="btn btn-icon bg-paper/15 text-paper backdrop-blur hover:bg-paper/25" aria-label="Share">
              <Icon name="arrowUpRight" size={18} />
            </button>
          </div>
        </div>
      </Cover>

      {cantDeliver && (
        <Notice tone="warn" title={tooFar ? `${r.name} is too far from you` : `${r.name} doesn’t deliver to ${area.state}`} className="mt-5">
          {tooFar ? `It’s about ${Math.round(km)} km away and only delivers within ${area.pricing?.maxKm} km. ` : r.state ? `It’s in ${r.state}. ` : ""}Change your delivery address, or{" "}
          <Link href="/vendors/restaurants" className="font-semibold underline">see stores {tooFar ? "near you" : `in ${area.state}`}</Link>.
        </Notice>
      )}

      {/* Fact strip */}
      <div className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-[20px] border hairline bg-[var(--hair)] sm:grid-cols-4">
        {[
          { k: "Rating", v: rating && rating > 0 ? `★ ${rating.toFixed(1)}` : "New" },
          { k: "Prep time", v: prep ? `${prep}–${prep + 10} min` : "-" },
          { k: "Delivery", v: cantDeliver ? "Not to you" : fee !== null ? `${naira(fee)}${km !== null ? `, ${km < 1 ? "under 1" : Math.round(km)} km` : ""}` : "By distance" },
          { k: "Status", v: isOpen ? "Taking orders" : "Not taking orders" },
        ].map((f) => (
          <div key={f.k} className="bg-chalk px-5 py-4">
            <p className="t-eyebrow">{f.k}</p>
            <p className="t-num mt-1 text-[17px] font-semibold">{f.v}</p>
          </div>
        ))}
      </div>

      <div className="tabs mt-8">
        {(["menu", "reviews", "info"] as const).map((t) => (
          <button key={t} data-active={tab === t} onClick={() => setTab(t)} className="capitalize">
            {t}
          </button>
        ))}
      </div>

      {tab === "menu" && (
        <div className="grid gap-10 pt-6 lg:grid-cols-[1fr_340px]">
          <div>
            <div className="sticky top-[68px] z-20 -mx-4 flex items-center gap-3 bg-paper/90 px-4 py-3 backdrop-blur-xl sm:-mx-0 sm:px-0">
              <div className="input-group w-48 shrink-0 sm:w-64">
                <span className="input-adorn">
                  <Icon name="search" size={16} />
                </span>
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search menu" className="input !h-10 !rounded-full !text-[14px]" />
              </div>
              <div className="scroll-x flex gap-1.5">
                {grouped.map(([cat]) => (
                  <button key={cat} className="chip !h-9" data-active={(active ?? grouped[0]?.[0]) === cat} onClick={() => jump(cat)}>
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {menuLoading && items.length === 0 ? (
              <div className="mt-6 grid gap-4 md:grid-cols-2">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="skel h-32" />
                ))}
              </div>
            ) : grouped.length === 0 ? (
              <Empty icon="utensils" title={q ? "Nothing on the menu matches" : "The menu is being written"} body={q ? "Try a shorter search." : "This kitchen hasn’t published dishes yet."} />
            ) : (
              grouped.map(([cat, list]) => (
                <section key={cat} id={slug(cat)} data-cat={cat} ref={(el) => { sectionRefs.current[cat] = el; }} className="pt-8">
                  <h2 className="mb-4 flex items-baseline gap-3 text-[26px]">
                    {cat} <span className="t-num text-[13px] font-normal text-mute">{list.length}</span>
                  </h2>
                  <div className="grid gap-3 md:grid-cols-2">
                    {list.map((it) => {
                      const n = cartQty(it.id);
                      const soldOut = !it.available || detailById.get(it.id)?.stockStatus === "OUT_OF_STOCK";
                      return (
                        <button
                          key={it.id}
                          onClick={() => setOpen(it)}
                          disabled={soldOut}
                          className={cn(
                            "group relative flex gap-4 rounded-[20px] border bg-chalk p-3 text-left transition-all duration-300",
                            n > 0 ? "border-ink" : "hairline hover:-translate-y-0.5 hover:shadow-[var(--shadow-2)]",
                            soldOut && "opacity-55",
                          )}
                        >
                          <div className="min-w-0 flex-1 py-1 pl-1">
                            <p className="font-semibold leading-snug">{it.name}</p>
                            {it.description && <p className="mt-1 line-clamp-2 text-[13.5px] text-mute">{it.description}</p>}
                            <div className="mt-3 flex items-baseline gap-2">
                              <span className="t-num text-[15px] font-semibold">{naira(it.discountPrice ?? it.price)}</span>
                              {it.discountPrice && <span className="t-num text-[12.5px] text-mute line-through">{naira(it.price)}</span>}
                              {soldOut && <span className="stamp text-pepper">Sold out</span>}
                              {(detailById.get(it.id)?.variants.length ?? 0) > 0 && <span className="text-[12px] text-mute">Has options</span>}
                            </div>
                          </div>
                          <Cover src={it.imageUrl} name={it.name} className="size-28 shrink-0" rounded="rounded-[14px]">
                            <span
                              className={cn(
                                "absolute bottom-2 right-2 grid size-8 place-items-center rounded-full shadow-md transition-transform duration-300 group-hover:scale-110",
                                n > 0 ? "bg-ink text-paper" : "bg-chalk text-ink",
                              )}
                            >
                              {n > 0 ? <span className="t-num text-[12.5px] font-bold">{n}</span> : <Icon name="plus" size={16} strokeWidth={2.4} />}
                            </span>
                          </Cover>
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))
            )}
          </div>

          {/* Bag */}
          <aside className="hidden lg:block">
            <div className="ticket sticky top-[92px] p-5 [--ticket-pad:20px]">
              <p className="t-eyebrow">Your bag</p>
              <p className="mt-1 font-display text-[22px] font-bold">{r.name}</p>
              <div className="ticket-tear" />
              {inCart.length === 0 ? (
                <p className="py-6 text-center text-[14px] text-mute">Tap a dish to start your order.</p>
              ) : (
                <ul className="max-h-[320px] space-y-3 overflow-y-auto">
                  {inCart.map((e) => (
                    <li key={e.item.id} className="flex items-start gap-3 text-[14px]">
                      <span className="t-num font-semibold">{e.qty}×</span>
                      <span className="flex-1">{e.item.name}</span>
                      <span className="t-num">{naira(Number(e.item.price) * e.qty)}</span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="ticket-tear" />
              <div className="flex items-baseline justify-between">
                <span className="text-mute">Subtotal</span>
                <span className="t-num text-[22px] font-semibold">{naira(subtotal)}</span>
              </div>
              <Link href="/cart" className={cn("btn btn-accent btn-lg btn-block mt-4", inCart.length === 0 && "pointer-events-none opacity-40")}>
                Checkout <Icon name="arrowRight" size={17} />
              </Link>
              {!isOpen && <p className="mt-3 text-center text-[12.5px] text-pepper-deep">This kitchen isn’t taking orders right now.</p>}
            </div>
          </aside>
        </div>
      )}

      {tab === "reviews" && (
        <div className="pt-8">
          <ReviewsPanel restaurantId={r.id} />
        </div>
      )}

      {tab === "info" && (
        <div className="grid gap-6 pt-8 lg:grid-cols-2">
          <div className="panel p-6">
            <p className="t-eyebrow">Find them</p>
            <p className="mt-2 text-[16px] font-semibold">{r.address}</p>
            {r.phone && (
              <a href={`tel:${r.phone}`} className="btn btn-ghost btn-sm mt-4">
                <Icon name="phone" size={15} /> {r.phone}
              </a>
            )}
          </div>
          <div className="overflow-hidden rounded-[20px] border hairline">
            {lat != null && lng != null ? (
              <Map center={{ lat: Number(lat), lng: Number(lng) }} zoom={15} markers={[{ id: r.id, kind: "vendor", lat: Number(lat), lng: Number(lng), label: r.name }]} height={260} />
            ) : (
              <div className="grid h-[260px] place-items-center bg-paper-2 text-[14px] text-mute">Location pin not set by the vendor</div>
            )}
          </div>
        </div>
      )}

      <ItemSheet
        item={open}
        detail={open ? detailById.get(open.id) : undefined}
        open={!!open}
        onClose={() => setOpen(null)}
        unavailable={!isOpen ? "Kitchen is closed" : tooFar ? "Too far from you" : cantDeliver ? `Doesn’t deliver to ${area.state}` : null}
        onAdd={(line, qty, note) => {
          const switching = cart.restaurantId && cart.restaurantId !== r.id;
          addItem(r.id, r.name, line, qty);
          if (note) updateNote(line.id, note);
          setOpen(null);
          toast.success(`${qty}× ${line.name}`, switching ? "Started a new bag. One kitchen per order." : "Added to your bag");
        }}
      />
    </div>
  );
}
