"use client";

import Link from "next/link";
import { useGetVendorDashboardQuery } from "@/features/vendor/vendorOrdersApi";
import { useGetEarningsSummaryQuery } from "@/features/vendor/earningsApi";
import { useGetInventoryQuery } from "@/features/vendor/inventoryApi";
import { useGetReviewsQuery } from "@/features/vendor/reviewsApi";
import { ORDER_STATUS_META } from "@/features/orders/statusMeta";
import { useAuth } from "@/features/auth/hooks";
import { compactNaira, greeting, naira, relativeTime, shortId } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { Icon, type IconName } from "@/components/ds/Icon";
import { Empty, ErrorState, Stamp } from "@/components/ds/Feedback";
import { Stat } from "@/components/ds/Layout";

export function StoreOverview({ storeId }: { storeId: string }) {
  const { user } = useAuth();
  const { data: m, isLoading, isError, error, refetch } = useGetVendorDashboardQuery(storeId, { pollingInterval: 30000 });
  const earn = useGetEarningsSummaryQuery(storeId);
  const inv = useGetInventoryQuery(storeId);
  const rev = useGetReviewsQuery(storeId);

  if (isError) return <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />;

  const actions: { href: string; icon: IconName; label: string; count: number; tone: string }[] = m
    ? [
        { href: `/vendor/${storeId}/orders`, icon: "bell" as IconName, label: "new orders waiting", count: m.actionRequired.newOrdersCount, tone: "bg-pepper text-paper" },
        { href: `/vendor/${storeId}/inventory`, icon: "alert" as IconName, label: "items low on stock", count: m.actionRequired.lowStockAlertsCount, tone: "bg-palm text-ink" },
      ].filter((a) => a.count > 0)
    : [];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="t-eyebrow">{greeting()}, {user?.name?.split(" ")[0]}</p>
          <h1 className="t-display mt-1 text-[clamp(36px,4.5vw,56px)]">Today at a glance.</h1>
        </div>
        <Link href={`/vendor/${storeId}/orders`} className="btn btn-primary">Open order board <Icon name="arrowRight" size={16} /></Link>
      </div>

      {actions.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {actions.map((a) => (
            <Link key={a.href} href={a.href} className={`lift flex items-center gap-3 rounded-full py-2 pl-2 pr-5 ${a.tone}`}>
              <span className="t-num grid size-9 place-items-center rounded-full bg-paper/20 font-bold">{a.count}</span>
              <span className="font-semibold">{a.label}</span>
              <Icon name="arrowRight" size={15} />
            </Link>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {isLoading || !m ? (
          [0, 1, 2, 3].map((i) => <div key={i} className="skel h-[130px] rounded-[20px]" />)
        ) : (
          <>
            <Stat tone="ink" label="Revenue today" value={naira(m.todayMetrics.totalRevenue)} icon="trend" sub={earn.data ? `${compactNaira(earn.data.thisWeekEarnings)} this week` : undefined} />
            <Stat label="Orders today" value={m.todayMetrics.totalOrders} icon="receipt" sub={`${m.todayMetrics.completedCount} completed`} />
            <Stat label="In progress" value={m.todayMetrics.pendingCount} icon="flame" sub="pending or cooking" />
            <Stat label="Rating" value={rev.data ? Number(rev.data.overallRating).toFixed(1) : "—"} icon="star" sub={rev.data ? `${rev.data.totalReviews} reviews` : undefined} />
          </>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <section className="panel p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[22px]">Recent orders</h2>
            <Link href={`/vendor/${storeId}/orders?tab=completed`} className="t-link text-[13.5px]">History</Link>
          </div>
          {!m ? (
            <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="skel h-12" />)}</div>
          ) : m.recentOrders.length === 0 ? (
            <Empty compact icon="receipt" title="No orders yet today" body="Make sure you’re open, and your menu has items in stock." />
          ) : (
            <table className="dtable">
              <thead>
                <tr><th>Order</th><th>Items</th><th>Status</th><th className="text-right">Total</th></tr>
              </thead>
              <tbody>
                {m.recentOrders.slice(0, 8).map((o) => (
                  <tr key={o.id}>
                    <td><span className="t-num font-semibold">{shortId(o.id)}</span><span className="block text-[12px] text-mute">{o.createdAt ? relativeTime(o.createdAt) : ""}</span></td>
                    <td className="max-w-[220px] truncate text-mute">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}</td>
                    <td><Stamp status={o.status}>{ORDER_STATUS_META[o.status]?.label}</Stamp></td>
                    <td className="t-num text-right font-semibold">{naira(Number(o.totalAmount))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <div className="space-y-6">
          <section className="panel p-6">
            <h2 className="mb-4 text-[20px]">Stock</h2>
            {inv.data ? (
              <>
                <div className="flex h-3 overflow-hidden rounded-full bg-paper-2">
                  {[
                    { n: inv.data.summary.available, c: "bg-leaf" },
                    { n: inv.data.summary.lowStock, c: "bg-palm" },
                    { n: inv.data.summary.outOfStock, c: "bg-pepper" },
                  ].map((s, i) => <span key={i} className={s.c} style={{ width: `${(s.n / Math.max(1, inv.data!.summary.total)) * 100}%` }} />)}
                </div>
                <div className="mt-4 grid grid-cols-3 text-center">
                  {[
                    { k: "In stock", v: inv.data.summary.available, d: "bg-leaf" },
                    { k: "Low", v: inv.data.summary.lowStock, d: "bg-palm" },
                    { k: "Out", v: inv.data.summary.outOfStock, d: "bg-pepper" },
                  ].map((s) => (
                    <div key={s.k}>
                      <p className="t-num text-[24px] font-semibold">{s.v}</p>
                      <p className="flex items-center justify-center gap-1.5 text-[12px] text-mute"><span className={`size-1.5 rounded-full ${s.d}`} />{s.k}</p>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="skel h-20" />
            )}
          </section>
          <section className="panel-ink grain relative overflow-hidden p-6">
            <p className="t-eyebrow !text-paper/50">Net earnings, all time</p>
            <p className="t-num mt-3 text-[34px] font-semibold">{earn.data ? naira(earn.data.totalNetEarnings) : "—"}</p>
            <p className="mt-1 text-[13px] text-paper/60">{earn.data ? `${compactNaira(earn.data.thisMonthEarnings)} this month · ${earn.data.settlementsCount} settlements` : ""}</p>
            <Link href={`/vendor/${storeId}/earnings`} className="mt-5 inline-flex items-center gap-1 text-[13.5px] font-semibold text-[var(--accent)]">See payouts <Icon name="arrowRight" size={14} /></Link>
          </section>
        </div>
      </div>
    </div>
  );
}
