"use client";

import { useState } from "react";
import { useSubmitReviewMutation } from "@/features/discovery/discoveryApi";
import { getErrorMessage } from "@/lib/utils/apiError";
import { cn } from "@/lib/utils/cn";
import { Icon } from "@/components/ds/Icon";
import { Notice } from "@/components/ds/Form";
import { Spinner } from "@/components/ds/Feedback";

function StarPicker({ value, onChange, size = 30 }: { value: number; onChange: (n: number) => void; size?: number }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div className="flex gap-1" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          onMouseEnter={() => setHover(n)}
          onClick={() => onChange(n)}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          className="transition-transform duration-200 hover:scale-110 active:scale-95"
        >
          <Icon name="star" size={size} filled={n <= shown} className={n <= shown ? "text-palm" : "text-paper-3"} strokeWidth={1.4} />
        </button>
      ))}
    </div>
  );
}

const SUBS = [
  { k: "ratingFood", label: "Food" },
  { k: "ratingPackaging", label: "Packaging" },
  { k: "ratingPrep", label: "Prep time" },
] as const;

/** Verified review — only delivered orders can be reviewed (ORD-008). */
export function ReviewForm({ restaurantId, orderId, restaurantName }: { restaurantId: string; orderId: string; restaurantName?: string }) {
  const [overall, setOverall] = useState(0);
  const [subs, setSubs] = useState<Record<string, number>>({});
  const [comment, setComment] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submit, { isLoading }] = useSubmitReviewMutation();

  if (done) {
    return (
      <div className="panel flex items-center gap-4 p-6">
        <span className="grid size-12 place-items-center rounded-full bg-leaf text-paper">
          <Icon name="check" size={22} strokeWidth={2.4} />
        </span>
        <div>
          <p className="font-display text-[20px] font-bold">Thanks for the review</p>
          <p className="text-[14px] text-mute">It helps {restaurantName ?? "the kitchen"} and everyone deciding what to eat.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="panel p-6">
      <p className="t-eyebrow">Rate your order</p>
      <h3 className="mt-1 text-[24px]">How was {restaurantName ?? "it"}?</h3>
      <div className="mt-4">
        <StarPicker value={overall} onChange={setOverall} size={34} />
      </div>
      <div className={cn("grid overflow-hidden transition-all duration-500", overall ? "mt-6 grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
        <div className="min-h-0 space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            {SUBS.map((s) => (
              <div key={s.k} className="rounded-[14px] bg-paper p-3">
                <p className="mb-1 text-[12.5px] font-semibold text-mute">{s.label}</p>
                <StarPicker value={subs[s.k] ?? 0} onChange={(n) => setSubs((x) => ({ ...x, [s.k]: n }))} size={20} />
              </div>
            ))}
          </div>
          <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} className="input" placeholder="What stood out? Portion, taste, how it arrived…" />
          {error && <Notice tone="error">{error}</Notice>}
          <button
            className="btn btn-primary"
            disabled={isLoading}
            onClick={async () => {
              setError(null);
              try {
                await submit({
                  restaurantId,
                  orderId,
                  ratingOverall: overall,
                  ...(subs.ratingFood ? { ratingFood: subs.ratingFood } : {}),
                  ...(subs.ratingPackaging ? { ratingPackaging: subs.ratingPackaging } : {}),
                  ...(subs.ratingPrep ? { ratingPrep: subs.ratingPrep } : {}),
                  ...(comment.trim() ? { comment: comment.trim() } : {}),
                }).unwrap();
                setDone(true);
              } catch (e) {
                setError(getErrorMessage(e as never));
              }
            }}
          >
            {isLoading ? <Spinner size={16} /> : "Post review"}
          </button>
        </div>
      </div>
    </div>
  );
}
