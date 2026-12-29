"use client";

import { useGetStoreEarningsQuery } from "@/features/vendor/earningsApi";
import { useGetVendorDashboardQuery } from "@/features/vendor/vendorOrdersApi";
import { bankName } from "@/features/rider/riderOnboardingApi";
import { compactNaira, dateShort, nairaExact } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { Empty, ErrorState, Stamp } from "@/components/ds/Feedback";
import { Stat } from "@/components/ds/Layout";

const orderCount = (n: number) => `${n} ${n === 1 ? "order" : "orders"}`;

export function StoreEarnings({ storeId }: { storeId: string }) {
  const e = useGetStoreEarningsQuery(storeId, { refetchOnMountOrArgChange: true });
  const d = useGetVendorDashboardQuery(storeId);
  if (e.isError) return <ErrorState message={normalizeApiError(e.error as never).message} onRetry={e.refetch} />;
  const sales = d.data?.sales;

  return (
    <div className="space-y-8">
      <h1 className="t-display text-[clamp(32px,4vw,48px)]">Earnings</h1>
      {!e.data ? (
        <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="skel h-[130px] rounded-[20px]" />)}</div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
            <Stat tone="ink" label="Ready for payout" value={nairaExact(e.data.ready.net)} icon="wallet" sub={orderCount(e.data.ready.orders)} />
            <Stat label="Not ready yet" value={nairaExact(e.data.waiting.net)} icon="clock" sub={orderCount(e.data.waiting.orders)} />
            <Stat label="On the way" value={nairaExact(e.data.onTheWay)} icon="bank" sub="payout being sent" />
            <Stat tone="accent" label="Paid out" value={nairaExact(e.data.paidOut)} icon="check" sub="all time" />
          </div>
          <p className="!mt-3 text-[13px] text-mute">
            You’re paid for your food after discounts, less our {e.data.commissionPct}% commission. Orders are ready for payout {e.data.delayHours} hours after delivery. Delivery, service fee and VAT aren’t included.
          </p>
        </>
      )}

      {sales && (
        <section className="panel p-6">
          <h2 className="text-[20px]">Food sales</h2>
          <p className="mb-4 text-[13px] text-mute">Before commission, by the day the order was placed.</p>
          <div className="grid grid-cols-3 gap-4">
            {[{ k: "Today", v: sales.today }, { k: "This week", v: sales.thisWeek }, { k: "This month", v: sales.thisMonth }].map((x) => (
              <div key={x.k}>
                <p className="t-eyebrow">{x.k}</p>
                <p className="t-num mt-1 text-[clamp(18px,3vw,26px)] font-semibold" title={nairaExact(x.v)}>{x.v >= 1_000_000 ? compactNaira(x.v) : nairaExact(x.v)}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-4 text-[24px]">Payouts</h2>
        {!e.data ? (
          <div className="skel h-48 rounded-[20px]" />
        ) : e.data.payouts.length === 0 ? (
          <Empty icon="bank" title="No payouts yet" body="They’ll appear here once we send money to your bank account." />
        ) : (
          <div className="panel overflow-x-auto p-2">
            <table className="dtable">
              <thead><tr><th>Payout</th><th>Date</th><th>To</th><th className="text-right">Food sales</th><th className="text-right">Commission</th><th className="text-right">Paid to you</th><th>Status</th></tr></thead>
              <tbody>
                {e.data.payouts.map((p) => (
                  <tr key={p.id}>
                    <td className="t-num font-semibold">{p.reference}{p.transferReference && <span className="block text-[12px] font-normal text-mute">Bank ref {p.transferReference}</span>}</td>
                    <td className="text-mute">{dateShort(p.closedAt ?? p.createdAt)}</td>
                    <td className="text-mute">{bankName(p.bankCode)} •••• {p.accountEnding}</td>
                    <td className="t-num text-right">{nairaExact(p.foodSales)}</td>
                    <td className="t-num text-right text-pepper">−{nairaExact(p.commission)}</td>
                    <td className="t-num text-right font-bold">{nairaExact(p.netAmount)}</td>
                    <td><Stamp status={p.status}>{p.status === "paid" ? "Paid" : "On the way"}</Stamp></td>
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
