"use client";

import Link from "next/link";
import { useListUsersQuery } from "@/features/admin/adminUsersApi";
import { useListVendorsQuery } from "@/features/admin/adminVendorsApi";
import { useListRidersQuery } from "@/features/admin/adminRidersApi";
import { useListAllOrdersQuery } from "@/features/admin/adminOrdersApi";
import { useGetAdminRewardsSummaryQuery } from "@/features/admin/adminRewardsApi";
import { useGetOrderAnalyticsQuery, useListApprovalsQuery } from "@/features/admin/governanceApi";
import { ORDER_STATUS_META } from "@/features/orders/statusMeta";
import { useAuth } from "@/features/auth/hooks";
import { compactNaira, greeting, naira, num, relativeTime, shortId } from "@/lib/format";
import { Icon } from "@/components/ds/Icon";
import { Stamp } from "@/components/ds/Feedback";
import { Stat } from "@/components/ds/Layout";

function Funnel({ a }: { a: { totalOrders: number; deliveredOrders: number; pendingOrders: number; cancelledOrders: number } }) {
  const rows = [
    { k: "Delivered", v: a.deliveredOrders, c: "bg-leaf" },
    { k: "In flight", v: a.pendingOrders, c: "bg-[var(--accent)]" },
    { k: "Cancelled / rejected", v: a.cancelledOrders, c: "bg-pepper" },
  ];
  const t = Math.max(1, a.totalOrders);
  return (
    <div>
      <div className="flex h-4 overflow-hidden rounded-full bg-paper-2">{rows.map((r) => <span key={r.k} className={r.c} style={{ width: `${(r.v / t) * 100}%` }} />)}</div>
      <ul className="mt-5 space-y-3">
        {rows.map((r) => (
          <li key={r.k} className="flex items-center gap-3 text-[14px]">
            <span className={`size-2.5 rounded-full ${r.c}`} />
            <span className="flex-1">{r.k}</span>
            <span className="t-num font-semibold">{num(r.v)}</span>
            <span className="t-num w-14 text-right text-mute">{((r.v / t) * 100).toFixed(1)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AdminDashboard() {
  const { user } = useAuth();
  const users = useListUsersQuery({ page: 1, limit: 1 });
  const vendors = useListVendorsQuery({ page: 1, limit: 1 });
  const riders = useListRidersQuery({ page: 1, limit: 100 });
  const orders = useListAllOrdersQuery({ page: 1, limit: 8 });
  const rewards = useGetAdminRewardsSummaryQuery();
  const analytics = useGetOrderAnalyticsQuery();
  const approvals = useListApprovalsQuery("pending");
  const pendingRiders = (riders.data?.data ?? []).filter((r) => r.verificationStatus === "pending").length;
  const onlineRiders = (riders.data?.data ?? []).filter((r) => r.isOnline).length;
  const a = analytics.data;

  return (
    <div className="space-y-8">
      <div>
        <p className="t-eyebrow">{greeting()}, {user?.name?.split(" ")[0]}</p>
        <h1 className="t-display mt-1 text-[clamp(36px,4.5vw,56px)]">The platform, right now.</h1>
      </div>

      {(pendingRiders > 0 || (approvals.data?.length ?? 0) > 0) && (
        <div className="flex flex-wrap gap-3">
          {(approvals.data?.length ?? 0) > 0 && (
            <Link href="/admin/approvals" className="lift flex items-center gap-3 rounded-full bg-[var(--accent)] py-2 pl-2 pr-5 text-[var(--accent-ink)]">
              <span className="t-num grid size-9 place-items-center rounded-full bg-paper/20 font-bold">{approvals.data!.length}</span>
              <span className="font-semibold">approvals waiting for a checker</span><Icon name="arrowRight" size={15} />
            </Link>
          )}
          {pendingRiders > 0 && (
            <Link href="/admin/riders" className="lift flex items-center gap-3 rounded-full bg-palm py-2 pl-2 pr-5 text-ink">
              <span className="t-num grid size-9 place-items-center rounded-full bg-paper/30 font-bold">{pendingRiders}</span>
              <span className="font-semibold">riders to verify</span><Icon name="arrowRight" size={15} />
            </Link>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat tone="ink" label="GMV" value={a ? compactNaira(a.totalRevenue) : orders.data ? "—" : "…"} icon="trend" sub={a ? `${num(a.totalOrders)} orders` : "analytics offline"} />
        <Stat label="Customers" value={users.data ? num(users.data.pagination.total) : "—"} icon="users" />
        <Stat label="Vendors" value={vendors.data ? num(vendors.data.pagination.total) : "—"} icon="store" />
        <Stat tone="accent" label="Riders online" value={riders.data ? `${onlineRiders}/${riders.data.pagination.total}` : "—"} icon="bike" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <section className="panel p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[22px]">Latest orders</h2>
            <Link href="/admin/orders" className="t-link text-[13.5px]">All orders</Link>
          </div>
          {!orders.data ? (
            <div className="space-y-2">{[0, 1, 2, 3].map((i) => <div key={i} className="skel h-11" />)}</div>
          ) : (
            <table className="dtable">
              <thead><tr><th>Order</th><th>Placed</th><th>Status</th><th className="text-right">Total</th></tr></thead>
              <tbody>
                {orders.data.data.map((o) => (
                  <tr key={o.id}>
                    <td className="t-num font-semibold">#{shortId(o.id)}</td>
                    <td className="text-mute">{o.createdAt ? relativeTime(o.createdAt) : "—"}</td>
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
            <h2 className="mb-5 text-[20px]">Order outcomes</h2>
            {a ? <Funnel a={a} /> : <p className="text-[14px] text-mute">Order analytics need the v1 admin service.</p>}
          </section>
          <section className="panel-ink grain relative overflow-hidden p-6">
            <p className="t-eyebrow !text-paper/50">Rewards liability</p>
            <p className="t-num mt-3 text-[32px] font-semibold">{rewards.data ? naira(rewards.data.totalWalletBalance) : "—"}</p>
            <p className="text-[13px] text-paper/60">held in customer wallets{rewards.data ? ` · ${num(rewards.data.loyaltyPointsOutstanding)} points outstanding` : ""}</p>
            <Link href="/admin/rewards" className="mt-5 inline-flex items-center gap-1 text-[13.5px] font-semibold text-[var(--accent)]">Rewards ledger <Icon name="arrowRight" size={14} /></Link>
          </section>
        </div>
      </div>
    </div>
  );
}
