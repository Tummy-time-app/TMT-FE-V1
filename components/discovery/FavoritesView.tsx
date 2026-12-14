"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useListRestaurantsQuery } from "@/features/restaurants/restaurantsApi";
import { useFavorites } from "@/lib/useFavorites";
import { useMounted } from "@/lib/useMounted";
import { getErrorMessage } from "@/lib/utils/apiError";
import { Icon } from "@/components/ds/Icon";
import { Empty, ErrorState } from "@/components/ds/Feedback";
import { RestaurantCard, RestaurantCardSkeleton } from "./RestaurantCard";

/** Saved kitchens and shops (kept on this device). */
export function FavoritesView() {
  const mounted = useMounted();
  const { favorites } = useFavorites();
  const { data = [], isLoading, isError, error, refetch } = useListRestaurantsQuery(undefined);
  const saved = useMemo(() => data.filter((r) => favorites.has(r.id)).sort((a, b) => Number(b.isOpen) - Number(a.isOpen)), [data, favorites]);
  const missing = mounted ? favorites.size - saved.length : 0;

  return (
    <div>
      <p className="t-eyebrow">Saved</p>
      <h1 className="t-display mt-2 text-[clamp(48px,8vw,104px)]">
        Your <span className="t-serif text-pepper">usuals</span>.
      </h1>
      <p className="mt-3 max-w-lg text-[15.5px] text-mute">Tap the heart on any kitchen or shop to keep it here. Open places float to the top.</p>

      <div className="mt-10">
        {!mounted || isLoading ? (
          <div className="grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <RestaurantCardSkeleton key={i} />)}</div>
        ) : isError ? (
          <ErrorState message={getErrorMessage(error as never)} onRetry={refetch} />
        ) : saved.length === 0 ? (
          <Empty
            icon="heart"
            title="Nothing saved yet"
            body="Find a place you love and tap the heart. It’ll be one tap away next time hunger strikes."
            action={<Link href="/vendors/restaurants" className="btn btn-primary">Browse kitchens <Icon name="arrowRight" size={16} /></Link>}
          />
        ) : (
          <>
            <div className="grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
              {saved.map((r, i) => <RestaurantCard key={r.id} restaurant={r} index={i} />)}
            </div>
            {missing > 0 && <p className="mt-8 text-[13px] text-mute">{missing} saved place{missing === 1 ? " is" : "s are"} no longer listed.</p>}
          </>
        )}
      </div>
    </div>
  );
}
