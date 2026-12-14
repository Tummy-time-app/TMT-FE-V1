"use client";

import { useMemo, useState } from "react";
import { useGetReviewsQuery, useReplyToReviewMutation } from "@/features/vendor/reviewsApi";
import type { Review } from "@/features/vendor/types";
import { relativeTime, shortId } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { cn } from "@/lib/utils/cn";
import { Icon } from "@/components/ds/Icon";
import { Empty, ErrorState, Spinner } from "@/components/ds/Feedback";
import { useToast } from "@/components/ds/Toast";
import { Stars } from "@/components/restaurant/ReviewsPanel";

function Card({ r, storeId }: { r: Review; storeId: string }) {
  const [reply, { isLoading }] = useReplyToReviewMutation();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const toast = useToast();
  const subs = [
    { k: "Food", v: r.ratingFood },
    { k: "Packaging", v: r.ratingPackaging },
    { k: "Prep", v: r.ratingPrep },
  ].filter((s) => s.v != null);

  return (
    <article className="panel p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Stars value={Number(r.ratingOverall)} size={16} />
          <p className="t-num mt-1 text-[12px] text-mute">Order {shortId(r.orderId)} · {r.createdAt ? relativeTime(r.createdAt) : ""}</p>
        </div>
        {subs.length > 0 && (
          <div className="flex gap-3 text-[12px] text-mute">
            {subs.map((s) => <span key={s.k}>{s.k} <b className="t-num text-ink">{Number(s.v).toFixed(0)}</b></span>)}
          </div>
        )}
      </div>
      <p className={cn("mt-3 text-[15px] leading-relaxed", !r.comment && "italic text-mute")}>{r.comment || "No comment, just stars."}</p>
      {r.vendorReply ? (
        <div className="mt-4 rounded-[14px] bg-[var(--accent-soft)] p-3 text-[14px]">
          <p className="t-eyebrow mb-1">Your reply</p>
          {r.vendorReply}
        </div>
      ) : open ? (
        <div className="mt-4 space-y-2">
          <textarea className="input" rows={3} autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Thank them, or explain what you’ll fix" />
          <div className="flex justify-end gap-2">
            <button className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>Cancel</button>
            <button
              className="btn btn-accent btn-sm"
              disabled={!text.trim() || isLoading}
              onClick={async () => {
                try {
                  await reply({ reviewId: r.id, restaurantId: storeId, vendorReply: text.trim() }).unwrap();
                  toast.success("Reply posted");
                } catch (e) {
                  toast.error("Couldn’t reply", normalizeApiError(e as never).message);
                }
              }}
            >
              {isLoading ? <Spinner size={13} /> : "Post reply"}
            </button>
          </div>
        </div>
      ) : (
        <button className="btn btn-soft btn-sm mt-4" onClick={() => setOpen(true)}><Icon name="edit" size={14} /> Reply</button>
      )}
    </article>
  );
}

export function StoreReviews({ storeId }: { storeId: string }) {
  const { data, isLoading, isError, error, refetch } = useGetReviewsQuery(storeId);
  const [filter, setFilter] = useState<"all" | "unanswered" | number>("all");
  const dist = useMemo(() => [5, 4, 3, 2, 1].map((n) => ({ n, c: (data?.reviews ?? []).filter((r) => Math.round(Number(r.ratingOverall)) === n).length })), [data]);
  const list = (data?.reviews ?? []).filter((r) => filter === "all" || (filter === "unanswered" ? !r.vendorReply : Math.round(Number(r.ratingOverall)) === filter));

  if (isError) return <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />;

  return (
    <div className="grid gap-8 lg:grid-cols-[300px_1fr]">
      <aside>
        <h1 className="t-display text-[clamp(32px,4vw,48px)]">Reviews</h1>
        <div className="panel-ink grain relative mt-6 overflow-hidden p-6">
          <p className="t-num text-[64px] font-semibold leading-none">{data ? Number(data.overallRating).toFixed(1) : "—"}</p>
          <div className="mt-2"><Stars value={Number(data?.overallRating ?? 0)} size={18} /></div>
          <p className="mt-2 text-[13px] text-paper/60">{data?.totalReviews ?? 0} verified reviews</p>
          <div className="mt-5 space-y-1.5">
            {dist.map((d) => (
              <button key={d.n} onClick={() => setFilter(filter === d.n ? "all" : d.n)} className={cn("flex w-full items-center gap-2 text-[12px]", filter === d.n ? "text-paper" : "text-paper/60")}>
                <span className="t-num w-3">{d.n}</span>
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-paper/10"><span className="block h-full rounded-full bg-[var(--accent)]" style={{ width: `${(d.c / Math.max(1, data?.reviews.length ?? 1)) * 100}%` }} /></span>
                <span className="t-num w-6 text-right">{d.c}</span>
              </button>
            ))}
          </div>
        </div>
      </aside>
      <div>
        <div className="mb-4 flex gap-2">
          <button className="chip" data-active={filter === "all" || undefined} onClick={() => setFilter("all")}>All</button>
          <button className="chip" data-active={filter === "unanswered" || undefined} onClick={() => setFilter("unanswered")}>Needs a reply · {(data?.reviews ?? []).filter((r) => !r.vendorReply).length}</button>
        </div>
        {isLoading ? (
          <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="skel h-36 rounded-[20px]" />)}</div>
        ) : list.length === 0 ? (
          <Empty icon="star" title="No reviews here" body="Customers can review after an order is delivered." />
        ) : (
          <div className="space-y-3">{list.map((r) => <Card key={r.id} r={r} storeId={storeId} />)}</div>
        )}
      </div>
    </div>
  );
}
