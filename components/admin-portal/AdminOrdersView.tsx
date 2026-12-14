"use client";

import { useState } from "react";
import { useListAllOrdersQuery, useOverrideOrderStatusMutation } from "@/features/admin/adminOrdersApi";
import { ORDER_STATUS_META } from "@/features/orders/statusMeta";
import type { Order, OrderStatus } from "@/features/orders/types";
import { dateTime, naira, relativeTime, shortId } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { Empty, ErrorState, Spinner, Stamp } from "@/components/ds/Feedback";
import { KV } from "@/components/ds/Layout";
import { Modal } from "@/components/ds/Modal";
import { Select } from "@/components/ds/Form";
import { useToast } from "@/components/ds/Toast";
import { AdminHeader, Pager, TablePanel } from "./AdminKit";

const FILTERS: (OrderStatus | "all")[] = ["all", "pending", "preparing", "ready_for_pickup", "out_for_delivery", "delivered", "cancelled", "rejected"];
const LIMIT = 20;

function Drawer({ o, onClose }: { o: Order; onClose: () => void }) {
  const [override, { isLoading }] = useOverrideOrderStatusMutation();
  const [next, setNext] = useState<OrderStatus>(o.status);
  const toast = useToast();
  return (
    <Modal open side onClose={onClose} eyebrow={`Order #${shortId(o.id)}`} title={naira(Number(o.totalAmount))}>
      <div className="space-y-6">
        <Stamp status={o.status}>{ORDER_STATUS_META[o.status]?.label}</Stamp>
        <div className="space-y-2">
          <KV k="Placed" v={o.createdAt ? dateTime(o.createdAt) : "—"} />
          <KV k="Customer" v={shortId(o.customerId)} mono />
          <KV k="Kitchen" v={shortId(o.restaurantId)} mono />
          <KV k="Payment" v={`${o.paymentMethod === "wallet" ? "Wallet" : "On delivery"} · ${o.paymentStatus ?? "—"}`} />
          <KV k="Address" v={o.deliveryAddress ?? "—"} />
          {o.riderInfo?.name && <KV k="Rider" v={`${o.riderInfo.name}${o.riderInfo.phone ? ` · ${o.riderInfo.phone}` : ""}`} />}
        </div>
        <div className="ticket p-4">
          {o.items.map((i, k) => (
            <div key={k} className="flex justify-between py-1 text-[14px]"><span>{i.quantity}× {i.name}</span><span className="t-num">{naira(i.unitPrice * i.quantity)}</span></div>
          ))}
        </div>
        <div className="rounded-[16px] border-2 border-dashed border-pepper/30 p-4">
          <p className="font-semibold">Override status</p>
          <p className="mb-3 text-[13px] text-mute">For support cases only. Customers and vendors see the change immediately.</p>
          <div className="flex gap-2">
            <Select value={next} onChange={(e) => setNext(e.target.value as OrderStatus)} wrapperClassName="flex-1">
              {Object.entries(ORDER_STATUS_META).map(([k, m]) => <option key={k} value={k}>{m.label}</option>)}
            </Select>
            <button
              className="btn btn-danger self-end"
              disabled={next === o.status || isLoading}
              onClick={async () => {
                try {
                  await override({ id: o.id, status: next }).unwrap();
                  toast.success("Status overridden");
                  onClose();
                } catch (e) {
                  toast.error("Override failed", normalizeApiError(e as never).message);
                }
              }}
            >
              {isLoading ? <Spinner size={14} /> : "Apply"}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

export function AdminOrdersView() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<OrderStatus | "all">("all");
  const [open, setOpen] = useState<Order | null>(null);
  const { data, isLoading, isError, error, refetch } = useListAllOrdersQuery({ page, limit: LIMIT, status: status === "all" ? undefined : status }, { pollingInterval: 30000 });
  if (isError) return <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />;

  return (
    <div>
      <AdminHeader title="Orders" sub="Every order on the platform, newest first." />
      <div className="scroll-x mb-4 flex gap-2">
        {FILTERS.map((f) => (
          <button key={f} className="chip" data-active={status === f || undefined} onClick={() => { setStatus(f); setPage(1); }}>{f === "all" ? "All" : ORDER_STATUS_META[f].label}</button>
        ))}
      </div>
      <TablePanel loading={isLoading} footer={data && <Pager page={page} totalPages={data.pagination.totalPages} total={data.pagination.total} onChange={setPage} />}>
        {data?.data.length === 0 ? (
          <Empty compact icon="receipt" title="No orders" body="Nothing matches this filter." />
        ) : (
          <table className="dtable">
            <thead><tr><th>Order</th><th>Placed</th><th>Items</th><th>Payment</th><th>Status</th><th className="text-right">Total</th></tr></thead>
            <tbody>
              {data?.data.map((o) => (
                <tr key={o.id} className="cursor-pointer" onClick={() => setOpen(o)}>
                  <td className="t-num font-semibold">#{shortId(o.id)}</td>
                  <td className="text-mute">{o.createdAt ? relativeTime(o.createdAt) : "—"}</td>
                  <td className="max-w-[260px] truncate">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}</td>
                  <td className="text-mute">{o.paymentMethod === "wallet" ? "Wallet" : "POD"}</td>
                  <td><Stamp status={o.status}>{ORDER_STATUS_META[o.status]?.label}</Stamp></td>
                  <td className="t-num text-right font-semibold">{naira(Number(o.totalAmount))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </TablePanel>
      {open && <Drawer o={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
