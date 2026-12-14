"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useAuth } from "@/features/auth/hooks";
import { useGetRiderEarningsHistoryQuery, useGetRiderEarningsSummaryQuery } from "@/features/rider/riderEarningsApi";
import { dateShort, naira, shortId, timeOnly } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { cn } from "@/lib/utils/cn";
import { Empty, ErrorState } from "@/components/ds/Feedback";
import { Stat } from "@/components/ds/Layout";

function Bars({ data, labels }: { data: number[]; labels: string[] }) {
  const max = Math.max(1, ...data);
  return (
    <div className="flex h-44 items-end gap-2">
      {data.map((v, i) => (
        <div key={i} className="group flex flex-1 flex-col items-center gap-2">
          <span className="t-num text-[11px] text-mute opacity-0 transition-opacity group-hover:opacity-100">{naira(v)}</span>
          <div className={cn("w-full rounded-t-[8px] transition-all", i === data.length - 1 ? "bg-[var(--accent)]" : "bg-ink/80")} style={{ height: `${Math.max(3, (v / max) * 100)}%` }} />
          <span className="text-[11px] text-mute">{labels[i]}</span>
        </div>
      ))}
    </div>
  );
}

export function RiderEarnings() {
  const { user } = useAuth();
  const s = useGetRiderEarningsSummaryQuery(user?.id ?? "", { skip: !user });
  const h = useGetRiderEarningsHistoryQuery(user?.id ?? "", { skip: !user });
  const rows = useMemo(() => h.data ?? [], [h.data]);
  const { week, labels } = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (6 - i)); return d; });
    return {
      week: days.map((d) => rows.filter((r) => new Date(r.createdAt).toDateString() === d.toDateString()).reduce((a, r) => a + Number(r.amount), 0)),
      labels: days.map((d) => d.toLocaleDateString("en-NG", { weekday: "short" })),
    };
  }, [rows]);
  if (s.isError) return <ErrorState message={normalizeApiError(s.error as never).message} onRetry={s.refetch} />;
  const avg = s.data && s.data.completedDeliveries ? s.data.totalEarnings / s.data.completedDeliveries : 0;

  return (
    <div className="space-y-8">
      <h1 className="t-display text-[clamp(32px,4vw,48px)]">Earnings</h1>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat tone="ink" label="All time" value={s.data ? naira(s.data.totalEarnings) : "—"} icon="wallet" />
        <Stat label="This week" value={naira(week.reduce((a, b) => a + b, 0))} icon="chart" />
        <Stat label="Deliveries" value={s.data?.completedDeliveries ?? "—"} icon="bike" />
        <Stat tone="accent" label="Average per trip" value={naira(Math.round(avg))} icon="trend" />
      </div>
      <section className="panel p-6">
        <h2 className="mb-6 text-[20px]">Last 7 days</h2>
        <Bars data={week} labels={labels} />
      </section>
      <section>
        <h2 className="mb-4 text-[22px]">Every delivery</h2>
        {h.isLoading ? (
          <div className="skel h-48 rounded-[20px]" />
        ) : rows.length === 0 ? (
          <Empty icon="bike" title="No earnings yet" body="Complete your first delivery and it shows up here." action={<Link href="/rider/deliveries" className="btn btn-accent">Find jobs</Link>} />
        ) : (
          <div className="panel overflow-x-auto p-2">
            <table className="dtable">
              <thead><tr><th>Date</th><th>Time</th><th>Order</th><th className="text-right">Earned</th></tr></thead>
              <tbody>
                {[...rows].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((r) => (
                  <tr key={r.id}>
                    <td>{dateShort(r.createdAt)}</td>
                    <td className="t-num text-mute">{timeOnly(r.createdAt)}</td>
                    <td className="t-num">#{shortId(r.orderId)}</td>
                    <td className="t-num text-right font-semibold text-leaf">+{naira(Number(r.amount))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

/** Deliveries grouped by day. */
export function RiderHistory() {
  const { user } = useAuth();
  const { data = [], isLoading } = useGetRiderEarningsHistoryQuery(user?.id ?? "", { skip: !user });
  const groups = useMemo(() => {
    const m = new Map<string, typeof data>();
    [...data].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).forEach((r) => {
      const k = dateShort(r.createdAt);
      m.set(k, [...(m.get(k) ?? []), r]);
    });
    return [...m.entries()];
  }, [data]);

  return (
    <div className="max-w-3xl">
      <h1 className="t-display mb-8 text-[clamp(32px,4vw,48px)]">History</h1>
      {isLoading ? (
        <div className="skel h-64 rounded-[20px]" />
      ) : groups.length === 0 ? (
        <Empty icon="history" title="No deliveries yet" body="Completed deliveries are listed here by day." />
      ) : (
        <div className="space-y-8">
          {groups.map(([day, list]) => (
            <section key={day}>
              <div className="mb-2 flex items-baseline justify-between">
                <h2 className="t-eyebrow">{day}</h2>
                <span className="t-num text-[13px] font-semibold">{list.length} trips · {naira(list.reduce((a, r) => a + Number(r.amount), 0))}</span>
              </div>
              <ul className="panel divide-y divide-[var(--line)]">
                {list.map((r) => (
                  <li key={r.id} className="flex items-center gap-4 px-5 py-3.5">
                    <span className="t-num w-14 text-[13px] text-mute">{timeOnly(r.createdAt)}</span>
                    <span className="t-num flex-1">Order #{shortId(r.orderId)}</span>
                    <span className="t-num font-semibold text-leaf">+{naira(Number(r.amount))}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
