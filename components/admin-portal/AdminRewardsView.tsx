"use client";

import { useGetAdminRewardsSummaryQuery } from "@/features/admin/adminRewardsApi";
import { naira, num } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { ErrorState } from "@/components/ds/Feedback";
import { Stat } from "@/components/ds/Layout";
import { AdminHeader } from "./AdminKit";

export function AdminRewardsView() {
  const { data: d, isLoading, isError, error, refetch } = useGetAdminRewardsSummaryQuery();
  if (isError) return <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />;
  if (isLoading || !d) return <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="skel h-[130px] rounded-[20px]" />)}</div>;
  const fdTotal = Math.max(1, d.freeDeliveriesEarned);

  return (
    <div className="space-y-8">
      <AdminHeader title="Rewards ledger" sub="Money and points the platform owes or has paid out." />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat tone="ink" label="Held in wallets" value={naira(d.totalWalletBalance)} icon="wallet" sub="current liability" />
        <Stat label="Wallet top-ups" value={naira(d.totalWalletDeposits)} icon="plus" />
        <Stat label="Cashback issued" value={naira(d.totalCashbackIssued)} icon="percent" />
        <Stat tone="accent" label="Rider earnings paid" value={naira(d.totalRiderEarningsPaid)} icon="bike" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="panel p-6">
          <p className="t-eyebrow">Loyalty points outstanding</p>
          <p className="t-num mt-3 text-[44px] font-semibold leading-none">{num(d.loyaltyPointsOutstanding)}</p>
          <p className="mt-2 text-[14px] text-mute">Worth {naira(Math.floor(d.loyaltyPointsOutstanding * 0.1))} if every point were redeemed today.</p>
        </section>
        <section className="panel p-6">
          <p className="t-eyebrow mb-4">Free-delivery credits</p>
          <div className="flex h-3 overflow-hidden rounded-full bg-paper-2">
            <span className="bg-leaf" style={{ width: `${(d.freeDeliveriesUsed / fdTotal) * 100}%` }} />
            <span className="bg-pepper" style={{ width: `${(d.freeDeliveriesExpired / fdTotal) * 100}%` }} />
          </div>
          <div className="mt-4 grid grid-cols-3 text-center">
            {[
              { k: "Earned", v: d.freeDeliveriesEarned },
              { k: "Used", v: d.freeDeliveriesUsed },
              { k: "Expired", v: d.freeDeliveriesExpired },
            ].map((x) => <div key={x.k}><p className="t-num text-[26px] font-semibold">{num(x.v)}</p><p className="text-[12px] text-mute">{x.k}</p></div>)}
          </div>
        </section>
      </div>
    </div>
  );
}
