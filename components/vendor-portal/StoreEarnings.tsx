"use client";

import { useGetEarningsSummaryQuery, useGetSettlementsQuery } from "@/features/vendor/earningsApi";
import { dateShort, naira } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { Empty, ErrorState, Stamp } from "@/components/ds/Feedback";
import { Stat } from "@/components/ds/Layout";

export function StoreEarnings({ storeId }: { storeId: string }) {
  const s = useGetEarningsSummaryQuery(storeId);
  const st = useGetSettlementsQuery(storeId);
  if (s.isError) return <ErrorState message={normalizeApiError(s.error as never).message} onRetry={s.refetch} />;
  const rows = st.data ?? [];
  const pending = rows.filter((r) => r.status === "pending").reduce((a, r) => a + Number(r.netEarnings), 0);
  const commission = rows.reduce((a, r) => a + Number(r.platformCommission), 0);
  const gross = rows.reduce((a, r) => a + Number(r.grossAmount), 0);

  return (
    <div className="space-y-8">
      <h1 className="t-display text-[clamp(32px,4vw,48px)]">Earnings</h1>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {!s.data ? (
          [0, 1, 2, 3].map((i) => <div key={i} className="skel h-[130px] rounded-[20px]" />)
        ) : (
          <>
            <Stat tone="ink" label="Net, all time" value={naira(s.data.totalNetEarnings)} icon="wallet" sub={`${s.data.settlementsCount} settlements`} />
            <Stat label="Today" value={naira(s.data.todayEarnings)} icon="clock" />
            <Stat label="This week" value={naira(s.data.thisWeekEarnings)} icon="trend" />
            <Stat tone="accent" label="This month" value={naira(s.data.thisMonthEarnings)} icon="chart" />
          </>
        )}
      </div>

      {rows.length > 0 && (
        <div className="panel grid gap-6 p-6 sm:grid-cols-3">
          <div>
            <p className="t-eyebrow">Awaiting payout</p>
            <p className="t-num mt-2 text-[28px] font-semibold">{naira(pending)}</p>
          </div>
          <div>
            <p className="t-eyebrow">Gross sales settled</p>
            <p className="t-num mt-2 text-[28px] font-semibold">{naira(gross)}</p>
          </div>
          <div>
            <p className="t-eyebrow">Platform commission</p>
            <p className="t-num mt-2 text-[28px] font-semibold">{naira(commission)}</p>
            {gross > 0 && <p className="text-[12.5px] text-mute">{((commission / gross) * 100).toFixed(1)}% effective rate</p>}
          </div>
        </div>
      )}

      <section>
        <h2 className="mb-4 text-[24px]">Settlements</h2>
        {st.isLoading ? (
          <div className="skel h-48 rounded-[20px]" />
        ) : rows.length === 0 ? (
          <Empty icon="bank" title="No settlements yet" body="Payouts appear here once delivered orders are settled to your bank." />
        ) : (
          <div className="panel overflow-x-auto p-2">
            <table className="dtable">
              <thead><tr><th>Reference</th><th>Date</th><th className="text-right">Gross</th><th className="text-right">Commission</th><th className="text-right">Other</th><th className="text-right">Net</th><th>Status</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="t-num font-semibold">{r.reference}</td>
                    <td className="text-mute">{dateShort(r.payoutDate ?? r.createdAt ?? "")}</td>
                    <td className="t-num text-right">{naira(Number(r.grossAmount))}</td>
                    <td className="t-num text-right text-pepper">−{naira(Number(r.platformCommission))}</td>
                    <td className="t-num text-right text-mute">{r.otherCharges ? `−${naira(Number(r.otherCharges))}` : "—"}</td>
                    <td className="t-num text-right font-bold">{naira(Number(r.netEarnings))}</td>
                    <td><Stamp status={r.status}>{r.status === "paid" ? "Paid" : "Pending"}</Stamp></td>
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
