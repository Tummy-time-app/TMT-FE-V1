"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useDeliveryArea } from "@/features/discovery/useDeliveryArea";
import { useDiscoverFoodQuery } from "@/features/food/foodApi";
import { CASHBACK_RATE, FREE_DELIVERY_MILESTONE, LOYALTY_POINTS_PER_COMPLETED_ORDER } from "@/features/rewards/constants";
import { naira } from "@/lib/format";
import { getErrorMessage } from "@/lib/utils/apiError";
import { Icon, type IconName } from "@/components/ds/Icon";
import { Empty, ErrorState } from "@/components/ds/Feedback";
import { Cover } from "@/components/discovery/Cover";

const PROGRAMMES: { href: string; icon: IconName; kicker: string; big: string; body: string; tone: string }[] = [
  { href: "/cashback", icon: "percent", kicker: "Always on", big: `${(CASHBACK_RATE * 100).toFixed(1)}%`, body: "cashback on every delivered order, paid into your wallet.", tone: "bg-leaf text-paper" },
  { href: "/free-deliveries", icon: "bike", kicker: "Punch card", big: `Every ${FREE_DELIVERY_MILESTONE}rd`, body: "order earns you a free delivery credit.", tone: "bg-ink text-paper" },
  { href: "/loyalty-points", icon: "sparkle", kicker: "Points", big: `+${LOYALTY_POINTS_PER_COMPLETED_ORDER}`, body: "points per order. 100 points = ₦10 in your wallet.", tone: "bg-palm text-ink" },
];

export function OffersView() {
  const { state, delivers, isChecking } = useDeliveryArea();
  const { data: dishes, isLoading: loadingDishes, isError, error, refetch } = useDiscoverFoodQuery(state, { skip: isChecking });
  const isLoading = isChecking || loadingDishes;
  const data = useMemo(() => dishes?.filter((l) => delivers(l.restaurant)), [dishes, delivers]);
  const deals = useMemo(
    () =>
      (data ?? [])
        .map((l) => ({ l, was: Number(l.item.price), now: Number(l.item.discountPrice ?? NaN) }))
        .filter((d) => Number.isFinite(d.now) && d.now > 0 && d.now < d.was)
        .sort((a, b) => b.was - b.now - (a.was - a.now)),
    [data],
  );

  return (
    <div>
      <h1 className="t-display text-[clamp(48px,8vw,112px)]">
        Pay less, <span className="t-serif text-pepper">eat more.</span>
      </h1>

      <section className="mt-12 grid gap-4 md:grid-cols-3">
        {PROGRAMMES.map((p, i) => (
          <Link key={p.href} href={p.href} className={`grain lift relative overflow-hidden rounded-[26px] p-7 ${p.tone}`} style={{ rotate: `${(i - 1) * 0.6}deg` }}>
            <div className="flex items-center justify-between">
              <span className="t-eyebrow opacity-70">{p.kicker}</span>
              <Icon name={p.icon} size={20} />
            </div>
            <p className="t-display mt-8 text-[56px]">{p.big}</p>
            <p className="mt-2 max-w-[24ch] text-[15px] opacity-80">{p.body}</p>
            <span className="mt-6 inline-flex items-center gap-1 text-[13.5px] font-semibold">See yours <Icon name="arrowRight" size={14} /></span>
          </Link>
        ))}
      </section>

      <section className="mt-16">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-[clamp(28px,4vw,44px)]">Marked down by kitchens</h2>
            <p className="mt-1 text-mute">Live prices set by each vendor. Biggest savings first.</p>
          </div>
          {deals.length > 0 && <span className="t-num text-[13px] text-mute">{deals.length} deals</span>}
        </div>
        {isError ? (
          <ErrorState message={getErrorMessage(error as never)} onRetry={refetch} />
        ) : isLoading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="skel h-72 rounded-[22px]" />)}</div>
        ) : deals.length === 0 ? (
          <Empty icon="tag" title="No markdowns right now" body="When kitchens discount a dish it shows up here. Your cashback and points still apply to every order." action={<Link href="/foods" className="btn btn-primary">Browse dishes</Link>} />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {deals.map(({ l, was, now }) => (
              <Link key={`${l.restaurant.id}-${l.item.id}`} href={`/vendors/restaurants/${l.restaurant.id}`} className="ticket lift group block overflow-hidden">
                <Cover src={l.item.imageUrl} name={l.item.name} className="aspect-[4/3]" rounded="rounded-none">
                  <span className="stamp absolute right-3 top-3 rotate-[6deg] bg-paper text-pepper">−{Math.round((1 - now / was) * 100)}%</span>
                </Cover>
                <div className="p-5">
                  <p className="font-display text-[18px] font-bold leading-tight">{l.item.name}</p>
                  <p className="truncate text-[13px] text-mute">{l.restaurant.name}</p>
                  <div className="ticket-tear" />
                  <p className="flex items-baseline justify-between">
                    <span className="t-num text-[20px] font-semibold">{naira(now)}</span>
                    <span className="text-[12.5px] text-leaf">save {naira(was - now)}</span>
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
