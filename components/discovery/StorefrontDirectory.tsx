"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useListRestaurantsQuery } from "@/features/restaurants/restaurantsApi";
import { useDeliveryArea } from "@/features/discovery/useDeliveryArea";
import { useProfile } from "@/lib/ProfileContext";
import { useMounted } from "@/lib/useMounted";
import { getErrorMessage } from "@/lib/utils/apiError";
import { cn } from "@/lib/utils/cn";
import { Icon, type IconName } from "@/components/ds/Icon";
import { Empty, ErrorState } from "@/components/ds/Feedback";
import { RestaurantCard, RestaurantCardSkeleton } from "./RestaurantCard";

type Sort = "recommended" | "rating" | "az";

/**
 * Directory of storefronts for one business type — kitchens, shops,
 * groceries. Client-side filter + sort over the catalogue; open places
 * first, closed ones dimmed at the end.
 */
export function StorefrontDirectory({
  businessType,
  businessCategory,
  title,
  accent,
  blurb,
  noun = "kitchen",
  emptyIcon = "utensils",
}: {
  businessType?: string;
  /** Narrow to one named market's stalls. */
  businessCategory?: string;
  title: string;
  accent: string;
  blurb: string;
  noun?: string;
  emptyIcon?: IconName;
}) {
  const params = useSearchParams();
  const mounted = useMounted();
  const { profile } = useProfile();
  const area = useDeliveryArea();
  const { data: raw, isLoading: loadingStores, isError, error, refetch } = useListRestaurantsQuery(businessType ? { businessType } : undefined);
  const isLoading = loadingStores || area.isChecking;
  const { state } = area;
  const data = useMemo(
    () => (raw ?? []).filter((r) => (!state || r.state === state) && (!businessCategory || (r.businessCategory?.trim() || r.name) === businessCategory)),
    [raw, businessCategory, state],
  );
  const [q, setQ] = useState(params.get("q") ?? "");
  const [cuisine, setCuisine] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>("recommended");
  const [openOnly, setOpenOnly] = useState(false);

  const cuisines = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of data) {
      for (const c of (r.cuisine ?? "").split(/[·,&/]/).map((s) => s.trim()).filter((s) => s && s !== "General")) {
        counts.set(c, (counts.get(c) ?? 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([c]) => c);
  }, [data]);

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    const isOpen = (r: (typeof data)[number]) => r.isOpen && (!r.storeStatus || r.storeStatus === "OPEN");
    const out = data.filter((r) => {
      if (term && !`${r.name} ${r.cuisine ?? ""} ${r.address}`.toLowerCase().includes(term)) return false;
      if (cuisine && !(r.cuisine ?? "").toLowerCase().includes(cuisine.toLowerCase())) return false;
      if (openOnly && !isOpen(r)) return false;
      return true;
    });
    out.sort((a, b) => {
      const open = Number(isOpen(b)) - Number(isOpen(a));
      if (open !== 0) return open;
      if (sort === "rating") return Number(b.rating ?? 0) - Number(a.rating ?? 0);
      if (sort === "az") return a.name.localeCompare(b.name);
      return 0;
    });
    return out;
  }, [data, q, cuisine, sort, openOnly]);

  const where = mounted && profile.address.city ? profile.address.city : null;

  return (
    <div>
      <header className="grid gap-8 pb-10 lg:grid-cols-[1.3fr_1fr] lg:items-end">
        <div style={{ animation: "rise .8s var(--ease-out-expo) both" }}>
          <h1 className="t-display text-[clamp(52px,8vw,112px)]">
            {title}
            <br />
            <span className="t-serif font-normal text-pepper">{accent}</span>
          </h1>
          {where && (
            <p className="mt-4 flex items-center gap-1.5 text-[15px] font-medium text-ink-3">
              <Icon name="pin" size={16} className="text-pepper" /> Near {where}
            </p>
          )}
        </div>
        <p className="max-w-md text-[16px] text-mute lg:justify-self-end" style={{ animation: "rise .8s var(--ease-out-expo) 120ms both" }}>
          {blurb}
        </p>
      </header>

      <div className="sticky top-[68px] z-30 -mx-4 border-y hairline bg-paper/90 px-4 py-3 backdrop-blur-xl sm:-mx-6 sm:px-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="input-group w-full lg:max-w-sm">
            <span className="input-adorn">
              <Icon name="search" size={18} />
            </span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Filter ${noun}s…`} className="input !h-11 !rounded-full" />
          </div>
          <div className="scroll-x flex flex-1 gap-2">
            <button className="chip" data-active={cuisine === null} onClick={() => setCuisine(null)}>
              All
            </button>
            {cuisines.map((c) => (
              <button key={c} className="chip" data-active={cuisine === c} onClick={() => setCuisine(cuisine === c ? null : c)}>
                {c}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <label className="flex cursor-pointer items-center gap-2 whitespace-nowrap text-[13.5px] font-semibold">
              <input type="checkbox" className="switch" checked={openOnly} onChange={(e) => setOpenOnly(e.target.checked)} />
              Open now
            </label>
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="input !h-10 !w-auto !rounded-full !py-0 !text-[13.5px] font-semibold">
              <option value="recommended">Recommended</option>
              <option value="rating">Top rated</option>
              <option value="az">A → Z</option>
            </select>
          </div>
        </div>
      </div>

      <div className="pt-8">
        {isLoading ? (
          <div className="grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <RestaurantCardSkeleton key={i} />
            ))}
          </div>
        ) : isError ? (
          <ErrorState message={getErrorMessage(error)} onRetry={refetch} />
        ) : list.length === 0 ? (
          <Empty
            icon={emptyIcon}
            title={data.length === 0 ? `No ${noun}s ${state ? `in ${state}` : "here"} yet` : `Nothing matches that`}
            body={data.length === 0 ? "We’re onboarding new places every week. Check back soon." : "Try another cuisine or clear your filters."}
            action={
              data.length > 0 && (
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    setQ("");
                    setCuisine(null);
                    setOpenOnly(false);
                  }}
                >
                  Clear filters
                </button>
              )
            }
          />
        ) : (
          <>
            <p className="t-num mb-6 text-[13px] text-mute">
              {list.length} {noun}
              {list.length === 1 ? "" : "s"}
            </p>
            <div className={cn("grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4")}>
              {list.map((r, i) => (
                <RestaurantCard key={r.id} restaurant={r} index={i} />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
