"use client";

import Link from "next/link";
import type { Restaurant } from "@/features/restaurants/types";
import type { FeedRestaurant } from "@/features/discovery/discoveryApi";
import { useDeliveryArea } from "@/features/discovery/useDeliveryArea";
import { useFavorites } from "@/lib/useFavorites";
import { naira } from "@/lib/format";
import { cn } from "@/lib/utils/cn";
import { Icon } from "@/components/ds/Icon";
import { Cover } from "./Cover";

type CardRestaurant = Restaurant & Partial<Pick<FeedRestaurant, "effectivePrepTime" | "deliveryFee" | "dimmed" | "isOrderable" | "nextOpeningTime" | "logoUrl">>;

function hrefFor(r: Restaurant) {
  return `/vendors/restaurants/${r.id}`;
}

/**
 * The one storefront card. Only shows facts the API actually returned —
 * no invented review counts or promos.
 */
export function RestaurantCard({
  restaurant: r,
  size = "md",
  index = 0,
  className,
}: {
  restaurant: CardRestaurant;
  size?: "sm" | "md" | "lg";
  index?: number;
  className?: string;
}) {
  const { isFavorite, toggle } = useFavorites();
  const fee = useDeliveryArea().feeFor(r);
  const fav = isFavorite(r.id);
  const closed = r.dimmed ?? (!r.isOpen || (r.storeStatus && r.storeStatus !== "OPEN"));
  const rating = r.rating != null ? Number(r.rating) : null;
  const eta = r.effectivePrepTime ?? null;

  return (
    <Link
      href={hrefFor(r)}
      className={cn("group block", className)}
      style={{ animation: `rise .7s var(--ease-out-expo) ${Math.min(index, 8) * 50}ms both` }}
    >
      <Cover
        src={r.coverImageUrl ?? r.imageUrl}
        name={r.name}
        dim={!!closed}
        className={cn(size === "lg" ? "aspect-[4/3]" : size === "sm" ? "aspect-[16/11]" : "aspect-[16/10]")}
      >
        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {closed ? (
              <span className="stamp bg-ink/80 text-paper backdrop-blur">
                {r.nextOpeningTime ? `Opens ${r.nextOpeningTime}` : "Closed now"}
              </span>
            ) : eta ? (
              <span className="t-num inline-flex items-center gap-1 rounded-full bg-chalk/95 px-2.5 py-1 text-[11.5px] font-semibold text-ink shadow-sm backdrop-blur">
                <Icon name="clock" size={12} strokeWidth={2.2} /> {eta}–{eta + 10} min
              </span>
            ) : null}
          </div>
          <button
            onClick={(e) => {
              e.preventDefault();
              toggle(r.id);
            }}
            aria-label={fav ? "Remove from favourites" : "Save to favourites"}
            aria-pressed={fav}
            className={cn(
              "grid size-9 place-items-center rounded-full backdrop-blur transition-all duration-300 active:scale-90",
              fav ? "bg-pepper text-white" : "bg-chalk/90 text-ink hover:bg-chalk",
            )}
          >
            <Icon name="heart" size={16} filled={fav} strokeWidth={2} />
          </button>
        </div>
      </Cover>
      <div className="mt-3 flex items-start justify-between gap-3 px-0.5">
        <div className="min-w-0">
          <h3 className={cn("truncate font-display font-bold tracking-tight", size === "lg" ? "text-[21px]" : "text-[17px]")}>{r.name}</h3>
          <p className="mt-0.5 truncate text-[13.5px] text-mute">
            {[r.cuisine && r.cuisine !== "General" ? r.cuisine : r.businessCategory, fee !== null ? `${naira(fee)} delivery` : r.deliveryFee != null ? `Delivery from ${naira(r.deliveryFee)}` : null]
              .filter(Boolean)
              .join(", ") || r.address}
          </p>
        </div>
        {rating != null && rating > 0 && (
          <span className="t-num mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-full bg-paper-2 px-2 py-0.5 text-[12.5px] font-semibold">
            <Icon name="star" size={12} filled className="text-palm" /> {rating.toFixed(1)}
          </span>
        )}
      </div>
    </Link>
  );
}

export function RestaurantCardSkeleton({ className }: { className?: string }) {
  return (
    <div className={className}>
      <div className="skel aspect-[16/10] rounded-[18px]" />
      <div className="skel mt-3 h-4 w-2/3" />
      <div className="skel mt-2 h-3 w-1/2" />
    </div>
  );
}
