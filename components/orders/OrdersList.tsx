"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/features/auth/hooks";
import { useListOrdersQuery } from "@/features/orders/ordersApi";
import { ORDER_STATUS_META } from "@/features/orders/statusMeta";
import { useListRestaurantsQuery } from "@/features/restaurants/restaurantsApi";
import type { Order } from "@/features/orders/types";
import { dateTime, naira, relativeTime, shortId } from "@/lib/format";
import { getErrorMessage } from "@/lib/utils/apiError";
import { Icon } from "@/components/ds/Icon";
import { Empty, ErrorState, SkeletonRows, Stamp } from "@/components/ds/Feedback";
import { PageHeader } from "@/components/ds/Layout";
import { Cover } from "@/components/discovery/Cover";

const LIVE = new Set(["pending", "confirmed", "preparing", "ready_for_pickup", "rider_arrived", "picked_up", "out_for_delivery"]);

function OrderRow({ o, name }: { o: Order; name: string }) {
  const meta = ORDER_STATUS_META[o.status];
  const count = o.items.reduce((s, i) => s + i.quantity, 0);
  return (
    <Link href={`/orders/${o.id}`} className="group flex items-center gap-4 rounded-[20px] p-3 transition-colors hover:bg-chalk">
      <Cover name={name} className="size-16 shrink-0" rounded="rounded-[14px]" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate font-display text-[18px] font-bold">{name}</p>
          <span className="t-num text-[12px] text-mute">{shortId(o.id)}</span>
        </div>
        <p className="truncate text-[13.5px] text-mute">
          {o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}
        </p>
        <p className="mt-0.5 text-[12.5px] text-mute">{dateTime(o.createdAt)} · {count} item{count === 1 ? "" : "s"}</p>
      </div>
      <div className="flex flex-col items-end gap-2">
        <span className="t-num font-semibold">{naira(o.totalAmount)}</span>
        <Stamp status={o.status} live={LIVE.has(o.status)}>{meta?.label ?? o.status}</Stamp>
      </div>
      <Icon name="chevronRight" size={18} className="text-mute transition-transform group-hover:translate-x-1" />
    </Link>
  );
}

export function OrdersList() {
  const router = useRouter();
  const { user, isAuthenticated, isSessionLoading } = useAuth();
  const [filter, setFilter] = useState<"all" | "delivered" | "cancelled">("all");

  useEffect(() => {
    if (!isSessionLoading && !isAuthenticated) router.replace("/login?redirect=/orders");
  }, [isSessionLoading, isAuthenticated, router]);

  const { data: orders = [], isLoading, isError, error, refetch } = useListOrdersQuery({ customerId: user?.id }, { skip: !user, pollingInterval: 30000 });
  const { data: restaurants = [] } = useListRestaurantsQuery();
  const names = useMemo(() => new Map(restaurants.map((r) => [r.id, r.name])), [restaurants]);

  const sorted = useMemo(() => [...orders].sort((a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime()), [orders]);
  const live = sorted.filter((o) => LIVE.has(o.status));
  const past = sorted.filter((o) => !LIVE.has(o.status)).filter((o) => filter === "all" || (filter === "delivered" ? o.status === "delivered" : o.status === "cancelled" || o.status === "rejected"));
  const spent = orders.filter((o) => o.status === "delivered").reduce((s, o) => s + Number(o.totalAmount), 0);

  return (
    <>
      <PageHeader
        eyebrow="Your orders"
        title={<>Every plate, <span className="t-serif font-normal text-pepper">on record.</span></>}
        description={orders.length ? `${orders.length} orders · ${naira(spent)} delivered so far` : undefined}
      />

      {isSessionLoading || isLoading ? (
        <SkeletonRows rows={5} />
      ) : isError ? (
        <ErrorState message={getErrorMessage(error)} onRetry={refetch} />
      ) : orders.length === 0 ? (
        <Empty icon="receipt" title="No orders yet" body="Your first order will show up here — with live tracking." action={<Link href="/vendors/restaurants" className="btn btn-primary">Find something good</Link>} />
      ) : (
        <div className="space-y-12">
          {live.length > 0 && (
            <section>
              <p className="t-eyebrow mb-3 flex items-center gap-2"><span className="size-2 animate-pulse rounded-full bg-pepper" /> On the way</p>
              <div className="grid gap-3 md:grid-cols-2">
                {live.map((o) => {
                  const meta = ORDER_STATUS_META[o.status];
                  return (
                    <Link key={o.id} href={`/orders/${o.id}`} className="panel-ink grain group relative overflow-hidden p-6">
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="t-eyebrow !text-paper/50">{shortId(o.id)} · {relativeTime(o.createdAt)}</p>
                          <p className="mt-2 font-display text-[26px] font-bold leading-tight">{names.get(o.restaurantId) ?? "Your order"}</p>
                        </div>
                        <span className="stamp stamp-dot stamp-live text-palm">{meta?.label}</span>
                      </div>
                      <div className="mt-6 flex items-center justify-between">
                        <span className="t-num text-[15px] text-paper/80">{naira(o.totalAmount)}</span>
                        <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold">
                          Track <Icon name="arrowRight" size={16} className="transition-transform group-hover:translate-x-1" />
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <p className="t-eyebrow">History</p>
              <div className="segmented">
                {(["all", "delivered", "cancelled"] as const).map((f) => (
                  <button key={f} data-active={filter === f} onClick={() => setFilter(f)} className="capitalize !h-8 !text-[12.5px]">
                    {f}
                  </button>
                ))}
              </div>
            </div>
            {past.length === 0 ? (
              <p className="py-10 text-center text-mute">Nothing here.</p>
            ) : (
              <div className="divide-y divide-[var(--hair)]">
                {past.map((o) => (
                  <OrderRow key={o.id} o={o} name={names.get(o.restaurantId) ?? "Order"} />
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </>
  );
}
