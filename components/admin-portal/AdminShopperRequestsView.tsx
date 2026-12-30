"use client";

import { useState } from "react";
import { useListShopperRequestsQuery, useUpdateShopperRequestStatusMutation } from "@/features/admin/adminShopperRequestsApi";
import type { ShopperRequest, ShopperRequestStatus } from "@/features/personalShopper/types";
import { naira, relativeTime, shortId } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { Empty, ErrorState, Spinner } from "@/components/ds/Feedback";
import { useToast } from "@/components/ds/Toast";
import { AdminHeader, Pager } from "./AdminKit";

const COLS: ShopperRequestStatus[] = ["submitted", "assigned", "shopping", "completed"];
const LABEL: Record<ShopperRequestStatus, string> = { submitted: "New", assigned: "Assigned", shopping: "Shopping", completed: "Delivered", cancelled: "Cancelled" };
const NEXT: Partial<Record<ShopperRequestStatus, ShopperRequestStatus>> = { assigned: "shopping", shopping: "completed" };

function Card({ r }: { r: ShopperRequest }) {
  const [update, { isLoading }] = useUpdateShopperRequestStatusMutation();
  const [name, setName] = useState(r.assignedShopperName ?? "");
  const toast = useToast();
  const go = async (status: ShopperRequestStatus, assignedShopperName?: string) => {
    try {
      await update({ id: r.id, status, assignedShopperName }).unwrap();
      toast.success(`Moved to ${LABEL[status]}`);
    } catch (e) {
      toast.error("Couldn’t update", normalizeApiError(e as never).message);
    }
  };
  return (
    <article className="ticket p-4">
      <div className="flex items-start gap-3">
        {r.photoDataUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={r.photoDataUrl} alt="" className="size-12 rounded-[10px] object-cover" />
        )}
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{r.quantity}× {r.itemName}</p>
          <p className="truncate text-[12.5px] text-mute">{[r.preferredBrand, r.preferredStore].filter(Boolean).join(", ") || "Any brand or store"}</p>
        </div>
        {r.budget ? <span className="t-num text-[13px] font-semibold">≤{naira(Number(r.budget))}</span> : null}
      </div>
      <p className="mt-2 truncate text-[12.5px] text-mute">{r.deliveryAddress}</p>
      <p className="t-num mt-1 text-[11.5px] text-mute-2">{shortId(r.id)}, {r.createdAt ? relativeTime(r.createdAt) : ""}</p>
      {r.status === "submitted" && (
        <div className="mt-3 flex gap-2">
          <input className="input !h-9 text-[13px]" placeholder="Shopper name" value={name} onChange={(e) => setName(e.target.value)} />
          <button className="btn btn-accent btn-sm" disabled={!name.trim() || isLoading} onClick={() => go("assigned", name.trim())}>{isLoading ? <Spinner size={13} /> : "Assign"}</button>
        </div>
      )}
      {r.assignedShopperName && r.status !== "submitted" && <p className="mt-2 text-[12.5px]">Shopper: <b>{r.assignedShopperName}</b></p>}
      {NEXT[r.status] && <button className="btn btn-primary btn-sm btn-block mt-3" disabled={isLoading} onClick={() => go(NEXT[r.status]!)}>{isLoading ? <Spinner size={13} /> : `Mark ${LABEL[NEXT[r.status]!].toLowerCase()}`}</button>}
      {r.status !== "completed" && r.status !== "cancelled" && <button className="mt-2 w-full text-center text-[12px] text-mute hover:text-pepper" onClick={() => go("cancelled")}>Cancel request</button>}
    </article>
  );
}

export function AdminShopperRequestsView() {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, error, refetch } = useListShopperRequestsQuery({ page, limit: 50 }, { pollingInterval: 30000 });
  if (isError) return <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />;
  const rows = data?.data ?? [];
  const cancelled = rows.filter((r) => r.status === "cancelled");

  return (
    <div>
      <AdminHeader title="Shopper requests" sub="Assign a shopper, then move each request along." />
      {isLoading ? (
        <div className="grid gap-4 lg:grid-cols-4">{COLS.map((c) => <div key={c} className="skel h-80 rounded-[22px]" />)}</div>
      ) : rows.length === 0 ? (
        <Empty icon="basket" title="No requests yet" body="Personal-shopper requests from customers land here." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-4">
          {COLS.map((c) => {
            const list = rows.filter((r) => r.status === c);
            return (
              <section key={c} className="rounded-[22px] bg-paper-2 p-3">
                <h2 className="flex items-center justify-between px-2 pb-3 pt-1 font-display text-[17px] font-bold">
                  {LABEL[c]} <span className="t-num rounded-full bg-ink px-2 text-[12px] text-paper">{list.length}</span>
                </h2>
                <div className="space-y-3">{list.length ? list.map((r) => <Card key={r.id} r={r} />) : <p className="py-6 text-center text-[13px] text-mute">Empty</p>}</div>
              </section>
            );
          })}
        </div>
      )}
      {cancelled.length > 0 && (
        <section className="mt-4 rounded-[22px] bg-paper-2 p-3">
          <h2 className="flex items-center justify-between px-2 pb-3 pt-1 font-display text-[17px] font-bold">
            {LABEL.cancelled} <span className="t-num rounded-full bg-ink px-2 text-[12px] text-paper">{cancelled.length}</span>
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{cancelled.map((r) => <Card key={r.id} r={r} />)}</div>
        </section>
      )}
      {data && <div className="mt-6"><Pager page={page} totalPages={data.pagination.totalPages} total={data.pagination.total} onChange={setPage} /></div>}
    </div>
  );
}
