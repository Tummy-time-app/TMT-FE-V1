"use client";

import Image from "next/image";
import Link from "next/link";
import { useGetHomeFeedQuery, type FeedRestaurant } from "@/features/discovery/discoveryApi";
import { useListRestaurantsQuery } from "@/features/restaurants/restaurantsApi";
import { useProfile } from "@/lib/ProfileContext";
import { Icon, type IconName } from "@/components/ds/Icon";
import { Reveal, SectionTitle } from "@/components/ds/Layout";
import { RestaurantCard, RestaurantCardSkeleton } from "@/components/discovery/RestaurantCard";

/**
 * Food separators for the ticker: chilli, noodle bowl, tomato. Pepper-red on
 * the ink strip; detail lines are knocked out with an ink stroke underneath.
 */
function MarqueeGlyph({ kind }: { kind: number }) {
  const line = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg width="34" height="34" viewBox="0 0 24 24" className={kind === 1 ? "translate-y-1 text-pepper" : "-translate-y-1 text-pepper"} aria-hidden>
      {kind === 0 && (
        <>
          <path fill="currentColor" d="M19.2 6.8c1.5 1.3 2 3.5 1.3 5.9-1.1 3.9-4.9 6.8-9.8 7-.9 0-1.1-1-.3-1.3 3.4-1.4 5.7-4.1 6.4-7.5.4-1.8 1-3.2 2.4-4.1z" />
          <path {...line} d="M18.6 7c.1-1.3.7-2.4 1.6-3" />
          <path {...line} d="M11.6 4.6c-1.2-.4-1.7.9-2.7.5-.8-.3-1.2.4-.9 1.1.6 1.4 1.7 2.5.4 4-1 1.2-2 2.3-2.4 4.1-.2.8-.4 1.6-.4 2.4" />
        </>
      )}
      {kind === 1 && (
        <>
          <path fill="currentColor" d="M3.6 13.6h16.8c.4 0 .6.3.6.6 0 2.7-2.2 4.6-4.6 4.6H7.6C5.2 18.8 3 16.9 3 14.2c0-.3.2-.6.6-.6z" />
          <path {...line} d="M2.8 12.2h18.4" />
          <path {...line} d="M10.5 5.2l9.5-.7M10.5 7.9l9.5-.3" />
          <path {...line} d="M7.4 4.4v6.2M9 4.6v5.8M5.6 6.2h1.4M5.6 8.4h1.4" />
        </>
      )}
      {kind === 2 && (
        <>
          <path fill="currentColor" d="M12 8.2c-1.6-1-4.4-1.2-6.3.6-1.8 1.7-2.1 4.5-1.2 6.7 1.1 2.8 3.6 4.8 6.1 4.6.6 0 .9-.3 1.4-.3s.8.3 1.4.3c2.5.2 5-1.8 6.1-4.6.9-2.2.6-5-1.2-6.7-1.9-1.8-4.7-1.6-6.3-.6z" />
          <path d="M12 8.4L10.2 6.6M12 8.4l2-1.6M12 8.4l-2.9.9M12 8.4l3 .8M12 8.4V5.2c0-.6.4-1.1 1-1.1" fill="none" stroke="var(--color-ink)" strokeWidth={4} strokeLinecap="round" />
          <path {...line} d="M12 8.4L10.2 6.6M12 8.4l2-1.6M12 8.4l-2.9.9M12 8.4l3 .8M12 8.4V5.2c0-.6.4-1.1 1-1.1" />
        </>
      )}
    </svg>
  );
}

export function Marquee() {
  const items = ["Party jollof", "Suya", "Ofada & ayamase", "Pepper soup", "Amala & ewedu", "Small chops", "Shawarma", "Zobo", "Nkwobi", "Fresh market runs"];
  const row = [...items, ...items];
  return (
    <div className="relative overflow-hidden border-y border-ink bg-ink py-4 text-paper">
      <div className="flex w-max animate-marquee items-center gap-10 pr-10">
        {row.map((t, i) => (
          <span key={i} className="flex items-center gap-10 whitespace-nowrap">
            <span className={i % 2 ? "t-serif text-[30px]" : "font-display text-[28px] font-bold tracking-tight"}>{t}</span>
            <MarqueeGlyph kind={i % 3} />
          </span>
        ))}
      </div>
    </div>
  );
}

function Rail({ title, eyebrow, items, href }: { title: string; eyebrow: string; items: FeedRestaurant[]; href: string }) {
  return (
    <Reveal className="mt-16 first:mt-0">
      <SectionTitle
        eyebrow={eyebrow}
        title={title}
        action={
          <Link href={href} className="btn btn-ghost btn-sm">
            See all <Icon name="arrowRight" size={15} />
          </Link>
        }
      />
      <div className="scroll-x -mx-4 flex gap-5 px-4 pb-2 sm:-mx-6 sm:px-6">
        {items.map((r, i) => (
          <RestaurantCard key={r.id} restaurant={r} index={i} className="w-[280px] shrink-0 sm:w-[320px]" />
        ))}
      </div>
    </Reveal>
  );
}

/** Zone-aware live sections from GET /api/v1/user/home; catalogue fallback. */
export function LiveFeed() {
  const { profile } = useProfile();
  const { data: feed, isLoading, isError } = useGetHomeFeedQuery(
    profile.address.lat && profile.address.lng ? { lat: profile.address.lat, lng: profile.address.lng } : undefined,
  );
  const { data: all = [], isLoading: allLoading } = useListRestaurantsQuery(undefined, { skip: !isError });

  const popular = feed?.sections.popularNearYou ?? [];
  const quick = feed?.sections.quickMeals ?? [];
  const loading = isLoading || (isError && allLoading);

  const hasContent = loading || popular.length > 0 || quick.length > 0 || (isError ? all.length > 0 : !!feed);
  if (!hasContent) return <div className="h-20" />;

  return (
    <section className="mx-auto max-w-[1320px] px-4 py-20 sm:px-6">
      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <RestaurantCardSkeleton key={i} />
          ))}
        </div>
      ) : isError ? (
        all.length > 0 && <Rail eyebrow="On the menu tonight" title="Kitchens worth the wait" items={all.slice(0, 10) as FeedRestaurant[]} href="/vendors/restaurants" />
      ) : (
        <>
          {popular.length > 0 && <Rail eyebrow="Rated highest near you" title="Popular near you" items={popular} href="/vendors/restaurants" />}
          {quick.length > 0 && <Rail eyebrow="Ready in 30 minutes or less" title="Quick bites" items={quick} href="/search?sort=fastest" />}
          {popular.length === 0 && quick.length === 0 && (
            <div className="panel-ink grain flex flex-col items-start gap-4 p-8 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="t-serif text-[32px] leading-tight">The kitchens near you are still lighting their stoves.</p>
                <p className="mt-2 text-paper/65">New vendors in your zone land here first — check back tonight.</p>
              </div>
              <Link href="/vendors/restaurants" className="btn btn-accent shrink-0">
                Browse everywhere
              </Link>
            </div>
          )}
        </>
      )}
    </section>
  );
}

const TILES: { key: string; title: string; body: string; href: string; img: string; tone: string; icon: IconName }[] = [
  { key: "food", title: "Food", body: "Local favourites to continental — cooked to order.", href: "/foods", img: "/images/jollof.png", tone: "bg-pepper text-white", icon: "utensils" },
  { key: "groceries", title: "Groceries", body: "Supermarket staples, household bits, cold drinks.", href: "/vendors/shops", img: "/images/max-food-basket.png", tone: "bg-palm text-ink", icon: "basket" },
  { key: "shop", title: "Markets", body: "Fresh produce straight from the market closest to you.", href: "/vendors/markets", img: "/images/fruit-basket.png", tone: "bg-leaf text-paper", icon: "leaf" },
  { key: "personal_shopper", title: "Personal shopper", body: "Send a list. We haggle, shop and deliver.", href: "/personal-shopper", img: "/images/food-basket.png", tone: "bg-ink text-paper", icon: "bag" },
];

export function ServiceTiles() {
  const { data: feed } = useGetHomeFeedQuery(undefined);
  const statusFor = (k: string) => feed?.serviceTiles.find((t) => t.key === k)?.status;

  return (
    <section className="mx-auto max-w-[1320px] px-4 sm:px-6">
      <SectionTitle eyebrow="Everything you need" title={<>One app. <span className="t-serif font-normal">Four ways</span> to fill the fridge.</>} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {TILES.map((t, i) => {
          const soon = statusFor(t.key) === "coming_soon";
          return (
            <Reveal key={t.key} delay={i * 80}>
              <Link href={t.href} className={`group relative flex h-[340px] flex-col overflow-hidden rounded-[24px] p-6 ${t.tone} lift`}>
                <div className="grain absolute inset-0" />
                <div className="relative flex items-center justify-between">
                  <span className="grid size-11 place-items-center rounded-full bg-white/15">
                    <Icon name={t.icon} size={20} />
                  </span>
                  {soon && <span className="stamp border-current/60 bg-white/10">Coming soon</span>}
                </div>
                <h3 className="relative mt-6 font-display text-[34px] font-extrabold tracking-[-0.04em]">{t.title}</h3>
                <p className="relative mt-2 max-w-[230px] text-[14.5px] opacity-80">{t.body}</p>
                <Image
                  src={t.img}
                  alt=""
                  width={260}
                  height={260}
                  className="absolute -bottom-10 -right-8 w-[62%] transition-transform duration-700 ease-[var(--ease-out-expo)] group-hover:-translate-y-2 group-hover:rotate-[-6deg]"
                />
                <span className="relative mt-auto inline-flex size-11 items-center justify-center rounded-full bg-white/15 transition-transform duration-500 group-hover:translate-x-1">
                  <Icon name="arrowRight" size={18} />
                </span>
              </Link>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}

export function RewardsStrip() {
  const perks = [
    { k: "Cashback", v: "₦ back", body: "on every ₦500 you spend, straight to your wallet.", href: "/cashback", icon: "percent" as const },
    { k: "Loyalty", v: "Points", body: "that turn into deliveries, discounts and treats.", href: "/loyalty-points", icon: "star" as const },
    { k: "Free delivery", v: "On us", body: "earned as you order — tracked down to the expiry date.", href: "/free-deliveries", icon: "bike" as const },
  ];
  return (
    <section className="mx-auto mt-24 max-w-[1320px] px-4 sm:px-6">
      <div className="panel-ink grain relative overflow-hidden px-6 py-12 sm:px-12 sm:py-16">
        <div className="absolute -right-24 -top-24 size-80 rounded-full bg-palm/90" aria-hidden />
        <div className="relative grid gap-10 lg:grid-cols-[1fr_1.6fr] lg:items-end">
          <div>
            <p className="t-eyebrow !text-paper/50">TummyTime rewards</p>
            <h2 className="mt-4 text-[44px] leading-[0.95] sm:text-[60px]">
              Eat well.
              <br />
              <span className="t-serif font-normal text-palm">Get paid</span> for it.
            </h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {perks.map((p) => (
              <Link key={p.k} href={p.href} className="group rounded-[20px] border border-paper/15 bg-paper/5 p-5 backdrop-blur transition-colors hover:bg-paper/10">
                <Icon name={p.icon} size={20} className="text-palm" />
                <p className="t-eyebrow mt-6 !text-paper/50">{p.k}</p>
                <p className="mt-1 font-display text-[30px] font-bold">{p.v}</p>
                <p className="mt-2 text-[13.5px] text-paper/65">{p.body}</p>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function EarnSplit() {
  return (
    <section className="mx-auto mt-24 grid max-w-[1320px] gap-4 px-4 sm:px-6 lg:grid-cols-2">
      <Reveal>
        <Link href="/business" className="group relative flex min-h-[380px] flex-col justify-between overflow-hidden rounded-[28px] bg-palm p-8 text-ink sm:p-10">
          <div className="grain absolute inset-0" />
          <div className="relative z-10">
            <span className="stamp">For kitchens & shops</span>
            <h3 className="mt-6 text-[44px] leading-[0.95] sm:text-[56px]">
              Your kitchen,
              <br />
              <span className="t-serif font-normal">fully booked.</span>
            </h3>
            <p className="mt-4 max-w-[min(24rem,58%)] text-[15.5px] text-ink/75">Menus with variants and extras, busy mode, bulk price updates, payouts you can audit — all from your phone.</p>
          </div>
          <span className="relative z-10 inline-flex items-center gap-2 font-semibold">
            Start selling <Icon name="arrowRight" size={18} className="transition-transform group-hover:translate-x-1" />
          </span>
          <Image src="/images/hamburger-1.png" alt="" width={864} height={1152} className="absolute -bottom-14 -right-6 w-[32%] max-w-[220px] transition-transform duration-700 group-hover:-rotate-6" />
        </Link>
      </Reveal>
      <Reveal delay={100}>
        <Link href="/riders" className="group relative flex min-h-[380px] flex-col justify-between overflow-hidden rounded-[28px] bg-leaf p-8 text-paper sm:p-10">
          <div className="grain absolute inset-0" />
          <div className="relative z-10">
            <span className="stamp">For riders</span>
            <h3 className="mt-6 text-[44px] leading-[0.95] sm:text-[56px]">
              Ride your hours.
              <br />
              <span className="t-serif font-normal text-palm">Keep your tips.</span>
            </h3>
            <p className="mt-4 max-w-[min(24rem,58%)] text-[15.5px] text-paper/75">Go online when you want, see every naira you earn per trip, and get paid on a schedule you can plan around.</p>
          </div>
          <span className="relative z-10 inline-flex items-center gap-2 font-semibold">
            Become a rider <Icon name="arrowRight" size={18} className="transition-transform group-hover:translate-x-1" />
          </span>
          <Image
            src="/images/bike.png"
            alt=""
            width={1060}
            height={928}
            className="absolute -bottom-6 -right-6 w-[40%] max-w-[280px] drop-shadow-[0_24px_24px_rgba(0,0,0,.3)] transition-transform duration-700 group-hover:translate-x-3"
          />
        </Link>
      </Reveal>
    </section>
  );
}
