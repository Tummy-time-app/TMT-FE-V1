"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useListOrdersQuery } from "@/features/orders/ordersApi";
import { useGetNotificationsQuery } from "@/features/notifications/notificationsApi";
import type { User } from "@/features/auth/types";
import { relativeTime, shortId, timeOnly } from "@/lib/format";
import { getErrorMessage } from "@/lib/utils/apiError";
import { cn } from "@/lib/utils/cn";
import { Icon } from "@/components/ds/Icon";
import { Empty, ErrorState } from "@/components/ds/Feedback";
import { AuthGate } from "@/components/shell/AuthGate";

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const y = new Date();
  y.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "short" });
}

function Feed({ user }: { user: User }) {
  const { data: orders = [] } = useListOrdersQuery({ customerId: user.id });
  const { data = [], isLoading, isError, error, refetch } = useGetNotificationsQuery(undefined, { pollingInterval: 20000 });

  // The notification log is global; only show events for this customer's orders.
  const groups = useMemo(() => {
    const mine = new Set(orders.map((o) => o.id));
    const list = data.filter((n) => mine.has(n.orderId)).sort((a, b) => b.timestamp.localeCompare(a.timestamp));
    const out: { day: string; items: typeof list }[] = [];
    for (const n of list) {
      const day = dayLabel(n.timestamp);
      const g = out.find((x) => x.day === day);
      if (g) g.items.push(n);
      else out.push({ day, items: [n] });
    }
    return out;
  }, [data, orders]);

  if (isError) return <ErrorState message={getErrorMessage(error as never)} onRetry={refetch} />;
  if (isLoading) return <div className="space-y-3">{[0, 1, 2, 3].map((i) => <div key={i} className="skel h-16 rounded-[16px]" />)}</div>;
  if (!groups.length)
    return <Empty icon="bell" title="All quiet" body="Updates about your orders (accepted, cooking, on the way) will land here." action={<Link href="/vendors/restaurants" className="btn btn-primary">Order something</Link>} />;

  return (
    <div className="space-y-10">
      {groups.map((g) => (
        <section key={g.day}>
          <h2 className="t-eyebrow mb-3">{g.day}</h2>
          <ol className="relative border-l-2 border-dashed border-paper-3 pl-6">
            {g.items.map((n, i) => (
              <li key={n.id} className="reveal relative pb-5 last:pb-0" data-shown style={{ animationDelay: `${i * 40}ms` }}>
                <span className={cn("absolute -left-[33px] top-3 grid size-4 place-items-center rounded-full ring-4 ring-paper", n.event === "ORDER_CREATED" ? "bg-ink" : "bg-pepper")} />
                <Link href={`/orders/${n.orderId}`} className="panel lift flex items-center gap-4 p-4">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-paper-2">
                    <Icon name={n.event === "ORDER_CREATED" ? "receipt" : "pulse"} size={17} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-snug">{n.message}</p>
                    <p className="t-num text-[12.5px] text-mute">Order {shortId(n.orderId)} · {relativeTime(n.timestamp)}</p>
                  </div>
                  <span className="t-num hidden text-[12.5px] text-mute sm:block">{timeOnly(n.timestamp)}</span>
                  <Icon name="chevronRight" size={16} className="text-mute-2" />
                </Link>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

export function NotificationsView() {
  return (
    <div>
      <p className="t-eyebrow">Inbox</p>
      <h1 className="t-display mb-10 mt-2 text-[clamp(44px,7vw,88px)]">Updates<span className="text-pepper">.</span></h1>
      <AuthGate>{(u) => <Feed user={u} />}</AuthGate>
    </div>
  );
}
