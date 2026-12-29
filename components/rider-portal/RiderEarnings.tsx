"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useAuth } from "@/features/auth/hooks";
import { canUseAllPortals } from "@/features/auth/roleHome";
import { useGetRiderEarningsQuery } from "@/features/rider/riderEarningsApi";
import { bankName } from "@/features/rider/riderOnboardingApi";
import type { RiderDelivery } from "@/features/rider/types";
import { dateShort, naira, nairaExact, shortId, timeOnly } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { cn } from "@/lib/utils/cn";
import { Empty, ErrorState, Stamp } from "@/components/ds/Feedback";
import { Notice } from "@/components/ds/Form";
import { Stat } from "@/components/ds/Layout";

function Bars({ data, labels }: { data: number[]; labels: string[] }) {
  const max = Math.max(1, ...data);
  return (
    <div className="flex h-44 gap-2">
      {data.map((v, i) => (
        <div key={i} className="group flex flex-1 flex-col items-center gap-2">
          <span className="t-num text-[11px] text-mute opacity-0 transition-opacity group-hover:opacity-100">{naira(v)}</span>
          <div className="flex min-h-0 w-full flex-1 items-end">
            <div className={cn("w-full rounded-t-[8px] transition-all", i === data.length - 1 ? "bg-[var(--accent)]" : "bg-ink/80")} style={{ height: `${Math.max(3, (v / max) * 100)}%` }} />
          </div>
          <span className="text-[11px] text-mute">{labels[i]}</span>
        </div>
      ))}
    </div>
  );
}

const Pay = ({ amount }: { amount: number | null }) =>
  amount === null ? <span className="text-[13px] text-mute">Not paid</span> : <span className="t-num font-semibold text-leaf">+{nairaExact(amount)}</span>;

function AdminNotice() {
  const { user } = useAuth();
  if (!canUseAllPortals(user?.role)) return null;
  return <Notice tone="info" className="mb-6">You’re signed in as an admin. Deliveries you make are listed here, but only riders are paid for them.</Notice>;
}

const trips = (n: number) => `${n} ${n === 1 ? "delivery" : "deliveries"}`;

export function RiderEarnings() {
  const { user } = useAuth();
  const { data, isError, error, refetch } = useGetRiderEarningsQuery(user?.id ?? "", { skip: !user, refetchOnMountOrArgChange: true });
  const { week, labels } = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (6 - i)); return d; });
    return {
      week: days.map((d) => (data?.deliveries ?? []).filter((r) => new Date(r.deliveredAt).toDateString() === d.toDateString()).reduce((a, r) => a + (r.amount ?? 0), 0)),
      labels: days.map((d) => d.toLocaleDateString("en-NG", { weekday: "short" })),
    };
  }, [data]);
  if (isError) return <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />;

  return (
    <div className="space-y-8">
      <h1 className="t-display text-[clamp(32px,4vw,48px)]">Earnings</h1>
      <AdminNotice />
      {!data ? (
        <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="skel h-[130px] rounded-[20px]" />)}</div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
            <Stat tone="ink" label="Ready for payout" value={nairaExact(data.ready.net)} icon="wallet" sub={trips(data.ready.orders)} />
            <Stat label="This week" value={nairaExact(data.waiting.net)} icon="clock" sub={trips(data.waiting.orders)} />
            <Stat label="On the way" value={nairaExact(data.onTheWay)} icon="bank" sub="payout being sent" />
            <Stat tone="accent" label="Paid out" value={nairaExact(data.paidOut)} icon="check" sub="all time" />
          </div>
          <p className="!mt-3 text-[13px] text-mute">
            You earn a share of each delivery fee, shown on the job before you accept it. Weeks run Monday to Sunday, and each week’s pay is ready from the next Monday.
          </p>
          <section className="panel p-6">
            <h2 className="mb-6 text-[20px]">Last 7 days</h2>
            <Bars data={week} labels={labels} />
          </section>
          <section>
            <h2 className="mb-4 text-[22px]">Payouts</h2>
            {data.payouts.length === 0 ? (
              <Empty compact icon="bank" title="No payouts yet" body="They’ll appear here once we send money to your bank account." />
            ) : (
              <ul className="panel divide-y divide-[var(--line)]">
                {data.payouts.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
                    <div className="min-w-0 flex-1 basis-48">
                      <p className="font-semibold">{bankName(p.bankCode)} •••• {p.accountEnding}</p>
                      <p className="t-num text-[13px] text-mute">{dateShort(p.closedAt ?? p.createdAt)}, {trips(p.orderCount)}{p.transferReference && `, bank ref ${p.transferReference}`}</p>
                    </div>
                    <Stamp status={p.status}>{p.status === "paid" ? "Paid" : "On the way"}</Stamp>
                    <span className="t-num font-bold">{nairaExact(p.netAmount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section>
            <h2 className="mb-4 text-[22px]">Every delivery</h2>
            {data.deliveries.length === 0 ? (
              <Empty icon="bike" title="No earnings yet" body="Complete your first delivery and it shows up here." action={<Link href="/rider/deliveries" className="btn btn-accent">Find jobs</Link>} />
            ) : (
              <div className="panel overflow-x-auto p-2">
                <table className="dtable">
                  <thead><tr><th>Date</th><th>Time</th><th>Order</th><th className="text-right">Earned</th></tr></thead>
                  <tbody>
                    {data.deliveries.map((r) => (
                      <tr key={r.orderId}>
                        <td>{dateShort(r.deliveredAt)}</td>
                        <td className="t-num text-mute">{timeOnly(r.deliveredAt)}</td>
                        <td className="t-num">{shortId(r.orderId)}</td>
                        <td className="whitespace-nowrap text-right"><Pay amount={r.amount} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

/** Deliveries grouped by day. */
export function RiderHistory() {
  const { user } = useAuth();
  const { data: earnings, isLoading, isError, error, refetch } = useGetRiderEarningsQuery(user?.id ?? "", { skip: !user, refetchOnMountOrArgChange: true });
  const groups = useMemo(() => {
    const m = new Map<string, RiderDelivery[]>();
    (earnings?.deliveries ?? []).forEach((r) => {
      const k = dateShort(r.deliveredAt);
      m.set(k, [...(m.get(k) ?? []), r]);
    });
    return [...m.entries()];
  }, [earnings]);
  if (isError) return <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />;

  return (
    <div className="max-w-3xl">
      <h1 className="t-display mb-8 text-[clamp(32px,4vw,48px)]">History</h1>
      <AdminNotice />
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
                <span className="t-num text-[13px] font-semibold">{trips(list.length)}, {nairaExact(list.reduce((a, r) => a + (r.amount ?? 0), 0))}</span>
              </div>
              <ul className="panel divide-y divide-[var(--line)]">
                {list.map((r) => (
                  <li key={r.orderId} className="flex items-center gap-4 px-5 py-3.5">
                    <span className="t-num w-14 text-[13px] text-mute">{timeOnly(r.deliveredAt)}</span>
                    <span className="t-num flex-1">Order {shortId(r.orderId)}</span>
                    <Pay amount={r.amount} />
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
