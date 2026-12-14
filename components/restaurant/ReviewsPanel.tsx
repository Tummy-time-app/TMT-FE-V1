"use client";

import { useGetRestaurantReviewsQuery } from "@/features/discovery/discoveryApi";
import { relativeTime } from "@/lib/format";
import { Icon } from "@/components/ds/Icon";
import { Empty } from "@/components/ds/Feedback";

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${value.toFixed(1)} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Icon key={i} name="star" size={size} filled={i <= Math.round(value)} className={i <= Math.round(value) ? "text-palm" : "text-paper-3"} strokeWidth={1.5} />
      ))}
    </span>
  );
}

/** Verified-order reviews (CAT-006/ORD-008): average, distribution, sub-scores, vendor replies. */
export function ReviewsPanel({ restaurantId }: { restaurantId: string }) {
  const { data, isLoading, isError } = useGetRestaurantReviewsQuery(restaurantId);

  if (isLoading) return <div className="skel h-48" />;
  if (isError || !data) return null;
  if (data.reviewCount === 0) {
    return <Empty compact icon="star" title="No reviews yet" body="Reviews come only from verified, delivered orders. Be the first." />;
  }

  const dist = [5, 4, 3, 2, 1].map((n) => ({ n, c: data.reviews.filter((r) => Math.round(Number(r.ratingOverall)) === n).length }));
  const avg = (k: "ratingFood" | "ratingPackaging" | "ratingPrep") => {
    const vals = data.reviews.map((r) => Number(r[k])).filter((v) => v > 0);
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  };
  const subs = [
    { k: "Food", v: avg("ratingFood") },
    { k: "Packaging", v: avg("ratingPackaging") },
    { k: "Prep time", v: avg("ratingPrep") },
  ].filter((s) => s.v != null);

  return (
    <div className="grid gap-8 lg:grid-cols-[300px_1fr]">
      <div className="panel h-fit p-6">
        <p className="t-num text-[64px] font-semibold leading-none tracking-tight">{data.averageRating.toFixed(1)}</p>
        <div className="mt-2">
          <Stars value={data.averageRating} size={16} />
        </div>
        <p className="mt-1 text-[13px] text-mute">{data.reviewCount} verified review{data.reviewCount === 1 ? "" : "s"}</p>
        <div className="mt-5 space-y-1.5">
          {dist.map((d) => (
            <div key={d.n} className="flex items-center gap-2 text-[12px]">
              <span className="t-num w-3 text-mute">{d.n}</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-paper-2">
                <div className="h-full rounded-full bg-ink" style={{ width: `${(d.c / data.reviewCount) * 100}%` }} />
              </div>
              <span className="t-num w-6 text-right text-mute">{d.c}</span>
            </div>
          ))}
        </div>
        {subs.length > 0 && (
          <div className="mt-5 grid grid-cols-3 gap-2 border-t hairline pt-4">
            {subs.map((s) => (
              <div key={s.k}>
                <p className="t-num text-[18px] font-semibold">{s.v!.toFixed(1)}</p>
                <p className="text-[11.5px] text-mute">{s.k}</p>
              </div>
            ))}
          </div>
        )}
      </div>
      <ul className="space-y-4">
        {data.reviews.slice(0, 12).map((r) => (
          <li key={r.id} className="border-b hairline pb-5 last:border-0">
            <div className="flex items-center gap-3">
              <Stars value={Number(r.ratingOverall)} />
              <span className="stamp text-leaf-bright">Verified order</span>
              <span className="ml-auto text-[12.5px] text-mute">{relativeTime(r.createdAt)}</span>
            </div>
            {r.comment && <p className="mt-3 text-[15px] leading-relaxed">“{r.comment}”</p>}
            {r.vendorReply && (
              <div className="mt-3 rounded-[14px] bg-paper-2 px-4 py-3 text-[14px]">
                <p className="t-eyebrow mb-1">Reply from the kitchen</p>
                {r.vendorReply}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
