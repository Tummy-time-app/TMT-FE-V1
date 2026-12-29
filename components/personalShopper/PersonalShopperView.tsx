"use client";

import Link from "next/link";
import { useListMyShopperRequestsQuery } from "@/features/personalShopper/personalShopperApi";
import type { ShopperRequest, ShopperRequestStatus } from "@/features/personalShopper/types";
import { useAuth } from "@/features/auth/hooks";
import { dateShort, naira, shortId } from "@/lib/format";
import { cn } from "@/lib/utils/cn";
import { Icon } from "@/components/ds/Icon";
import { Stamp } from "@/components/ds/Feedback";

const FLOW: ShopperRequestStatus[] = ["submitted", "assigned", "shopping", "completed"];
const LABEL: Record<ShopperRequestStatus, string> = { submitted: "Received", assigned: "Shopper assigned", shopping: "Shopping", completed: "Delivered", cancelled: "Cancelled" };

function RequestCard({ r }: { r: ShopperRequest }) {
  const idx = FLOW.indexOf(r.status);
  return (
    <article className="ticket p-5">
      <div className="flex items-start gap-4">
        {r.photoDataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={r.photoDataUrl} alt="" className="size-14 rounded-[12px] object-cover" />
        ) : (
          <span className="grid size-14 place-items-center rounded-[12px] bg-paper-2"><Icon name="basket" size={22} /></span>
        )}
        <div className="min-w-0 flex-1">
          <p className="font-display text-[18px] font-bold leading-tight">{r.quantity}× {r.itemName}</p>
          <p className="text-[13px] text-mute">{[r.preferredBrand, r.preferredStore].filter(Boolean).join(", ") || "Any brand, any store"}</p>
          <p className="t-num mt-1 text-[12px] text-mute-2">{shortId(r.id)}, {dateShort(r.createdAt ?? "")}</p>
        </div>
        <Stamp status={r.status} live={r.status === "shopping"}>{LABEL[r.status]}</Stamp>
      </div>
      {r.status !== "cancelled" && (
        <div className="mt-4 flex gap-1">
          {FLOW.map((s, i) => <span key={s} className={cn("h-1 flex-1 rounded-full", i <= idx ? "bg-ink" : "bg-paper-3")} />)}
        </div>
      )}
      <div className="ticket-tear" />
      <div className="flex items-center justify-between text-[13px]">
        <span className="truncate text-mute"><Icon name="pin" size={13} className="mr-1 inline" />{r.deliveryAddress}</span>
        {r.budget ? <span className="t-num shrink-0 font-semibold">≤ {naira(Number(r.budget))}</span> : null}
      </div>
      {r.assignedShopperName && <p className="mt-2 text-[13px]">Shopper: <b>{r.assignedShopperName}</b></p>}
    </article>
  );
}

/** Requests made before the service was paused, so customers can still follow them. */
function PastRequests({ userId }: { userId: string }) {
  const { data = [] } = useListMyShopperRequestsQuery(userId);
  if (data.length === 0) return null;
  return (
    <section className="mt-16">
      <h2 className="mb-4 text-[24px]">Your requests</h2>
      <div className="grid gap-4 lg:grid-cols-2">
        {[...data].sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "")).map((r) => <RequestCard key={r.id} r={r} />)}
      </div>
    </section>
  );
}

/** New requests are off until they can be paid for before the shopper sets out. */
export function PersonalShopperView() {
  const { user } = useAuth();
  return (
    <div>
      <span className="stamp text-pepper">Coming soon</span>
      <h1 className="t-display mt-5 max-w-4xl text-[clamp(48px,8vw,112px)]">
        Send a list. <span className="t-serif text-pepper">We’ll do the run.</span>
      </h1>
      <p className="mt-4 max-w-xl text-[16px] text-mute">
        Soon a real person will shop your list, check it, and bring it to your door. We’re not taking requests right now. Until then, you can order from shops and markets near you.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/vendors/shops" className="btn btn-primary btn-lg">Browse shops <Icon name="arrowRight" size={18} /></Link>
        <Link href="/vendors/markets" className="btn btn-ghost btn-lg">Browse markets</Link>
      </div>
      {user && <PastRequests userId={user.id} />}
    </div>
  );
}
