"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useDeliveryArea } from "@/features/discovery/useDeliveryArea";
import { useListRestaurantsQuery } from "@/features/restaurants/restaurantsApi";
import { getErrorMessage } from "@/lib/utils/apiError";
import { Icon } from "@/components/ds/Icon";
import { Empty, ErrorState } from "@/components/ds/Feedback";
import { Cover } from "./Cover";

interface Market {
  name: string;
  stalls: number;
  open: number;
  imageUrl?: string | null;
  cuisines: string[];
}

/** One card per named market (stalls grouped by businessCategory). */
export function MarketsIndex() {
  const { data = [], isLoading: loadingStores, isError, error, refetch } = useListRestaurantsQuery({ businessType: "market" });
  const { state, isChecking } = useDeliveryArea();
  const isLoading = loadingStores || isChecking;

  const markets = useMemo<Market[]>(() => {
    const by = new Map<string, Market>();
    for (const s of data) {
      if (state && s.state !== state) continue;
      const name = s.businessCategory?.trim() || s.name;
      const m = by.get(name) ?? { name, stalls: 0, open: 0, imageUrl: s.imageUrl, cuisines: [] };
      m.stalls += 1;
      if (s.isOpen) m.open += 1;
      if (!m.imageUrl && s.imageUrl) m.imageUrl = s.imageUrl;
      if (s.cuisine && !m.cuisines.includes(s.cuisine)) m.cuisines.push(s.cuisine);
      by.set(name, m);
    }
    return [...by.values()].sort((a, b) => b.open - a.open || b.stalls - a.stalls);
  }, [data, state]);

  return (
    <div>
      <header className="max-w-3xl">
        <h1 className="t-display text-[clamp(48px,8vw,112px)]">
          The market, <span className="t-serif text-leaf">minus the traffic.</span>
        </h1>
        <p className="mt-4 max-w-xl text-[16px] text-mute">
          Tomatoes, pepper, yam and fresh fish, picked by stall owners you can name, packed and sent to your door.
        </p>
      </header>

      <div className="mt-12">
        {isError ? (
          <ErrorState message={getErrorMessage(error as never)} onRetry={refetch} />
        ) : isLoading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="skel aspect-[4/5] rounded-[28px]" />)}</div>
        ) : markets.length === 0 ? (
          <Empty icon="basket" title={state ? `No markets in ${state} yet` : "No markets live yet"} body="As market stalls join TummyTime they’ll be grouped here by market." action={<Link href="/groceries" className="btn btn-primary">Shop groceries instead</Link>} />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {markets.map((m, i) => (
              <Link key={m.name} href={`/vendors/markets/${encodeURIComponent(m.name)}`} className="group lift relative block">
                <Cover src={m.imageUrl} name={m.name} className="aspect-[4/5]" rounded="rounded-[28px]">
                  <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/10 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-6 text-paper">
                    <span className="t-num text-[12px] opacity-60">No. {String(i + 1).padStart(2, "0")}</span>
                    <h2 className="mt-1 font-display text-[30px] font-bold leading-[0.95]">{m.name}</h2>
                    <p className="mt-2 text-[13.5px] opacity-75">
                      {m.stalls} stall{m.stalls === 1 ? "" : "s"}, {m.open} open now
                    </p>
                    {m.cuisines.length > 0 && <p className="mt-1 truncate text-[12.5px] opacity-60">{m.cuisines.slice(0, 3).join(", ")}</p>}
                  </div>
                  <span className="absolute right-5 top-5 grid size-11 place-items-center rounded-full bg-paper text-ink transition-transform duration-500 group-hover:rotate-[-45deg]">
                    <Icon name="arrowRight" size={18} />
                  </span>
                </Cover>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
