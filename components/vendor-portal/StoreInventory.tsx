"use client";

import { useMemo, useState } from "react";
import { useGetInventoryQuery, useUpdateStockMutation } from "@/features/vendor/inventoryApi";
import type { StockStatus, VendorMenuItem } from "@/features/vendor/types";
import { normalizeApiError } from "@/lib/utils/apiError";
import { cn } from "@/lib/utils/cn";
import { Icon } from "@/components/ds/Icon";
import { Empty, ErrorState, Spinner, Stamp } from "@/components/ds/Feedback";
import { useToast } from "@/components/ds/Toast";
import { Cover } from "@/components/discovery/Cover";

const LABEL: Record<StockStatus, string> = { AVAILABLE: "In stock", LOW_STOCK: "Low", OUT_OF_STOCK: "Out" };

function Row({ item }: { item: VendorMenuItem }) {
  const [update, { isLoading }] = useUpdateStockMutation();
  const [qty, setQty] = useState(item.stockQuantity != null ? String(item.stockQuantity) : "");
  const toast = useToast();
  const dirty = qty !== (item.stockQuantity != null ? String(item.stockQuantity) : "");
  const run = async (body: Parameters<typeof update>[0], msg: string) => {
    try {
      await update(body).unwrap();
      toast.success(msg);
    } catch (e) {
      toast.error("Couldn’t update stock", normalizeApiError(e as never).message);
    }
  };
  const threshold = item.lowStockThreshold ?? 5;
  const pct = item.stockQuantity != null ? Math.min(100, (item.stockQuantity / Math.max(threshold * 4, 1)) * 100) : null;

  return (
    <tr>
      <td>
        <div className="flex items-center gap-3">
          <Cover src={item.imageUrl} name={item.name} className="size-11 shrink-0" rounded="rounded-[10px]" />
          <div className="min-w-0">
            <p className="truncate font-semibold">{item.name}</p>
            <p className="text-[12px] text-mute">{item.category ?? "Uncategorised"}</p>
          </div>
        </div>
      </td>
      <td><Stamp status={item.stockStatus === "LOW_STOCK" ? "low" : item.stockStatus}>{LABEL[item.stockStatus]}</Stamp></td>
      <td className="w-48">
        {pct != null ? (
          <div className="h-1.5 overflow-hidden rounded-full bg-paper-2">
            <span className={cn("block h-full rounded-full", item.stockStatus === "OUT_OF_STOCK" ? "bg-pepper" : item.stockStatus === "LOW_STOCK" ? "bg-palm" : "bg-leaf")} style={{ width: `${pct}%` }} />
          </div>
        ) : (
          <span className="text-[12px] text-mute">Not tracked</span>
        )}
      </td>
      <td>
        <form
          className="flex items-center gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (dirty && qty !== "") void run({ menuItemId: item.id, stockQuantity: Number(qty) }, `${item.name}: ${qty} in stock`);
          }}
        >
          <button type="button" className="btn btn-icon btn-sm btn-soft" onClick={() => setQty(String(Math.max(0, Number(qty || 0) - 1)))}><Icon name="minus" size={13} /></button>
          <input className="input t-num !h-9 w-16 !px-2 text-center" inputMode="numeric" value={qty} placeholder="—" onChange={(e) => setQty(e.target.value.replace(/\D/g, ""))} />
          <button type="button" className="btn btn-icon btn-sm btn-soft" onClick={() => setQty(String(Number(qty || 0) + 1))}><Icon name="plus" size={13} /></button>
          <button className={cn("btn btn-sm btn-primary transition-opacity", dirty ? "opacity-100" : "pointer-events-none opacity-0")} disabled={isLoading}>
            {isLoading ? <Spinner size={13} /> : "Save"}
          </button>
        </form>
      </td>
      <td className="text-right">
        {item.stockStatus !== "OUT_OF_STOCK" ? (
          <button className="btn btn-ghost btn-sm" disabled={isLoading} onClick={() => run({ menuItemId: item.id, stockStatus: "OUT_OF_STOCK" }, `${item.name} marked sold out`)}>Sold out</button>
        ) : (
          <button className="btn btn-soft btn-sm" disabled={isLoading} onClick={() => run({ menuItemId: item.id, stockStatus: "AVAILABLE", available: true }, `${item.name} back in stock`)}>Restock</button>
        )}
      </td>
    </tr>
  );
}

export function StoreInventory({ storeId }: { storeId: string }) {
  const { data, isLoading, isError, error, refetch } = useGetInventoryQuery(storeId);
  const [filter, setFilter] = useState<"all" | StockStatus>("all");
  const [q, setQ] = useState("");
  const list = useMemo(
    () => (data?.items ?? []).filter((i) => (filter === "all" || i.stockStatus === filter) && i.name.toLowerCase().includes(q.toLowerCase())).sort((a, b) => ["OUT_OF_STOCK", "LOW_STOCK", "AVAILABLE"].indexOf(a.stockStatus) - ["OUT_OF_STOCK", "LOW_STOCK", "AVAILABLE"].indexOf(b.stockStatus)),
    [data, filter, q],
  );

  if (isError) return <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />;
  const s = data?.summary;

  return (
    <div>
      <h1 className="t-display text-[clamp(32px,4vw,48px)]">Inventory</h1>
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { k: "all" as const, label: "All items", v: s?.total, c: "" },
          { k: "AVAILABLE" as const, label: "In stock", v: s?.available, c: "text-leaf" },
          { k: "LOW_STOCK" as const, label: "Running low", v: s?.lowStock, c: "text-palm" },
          { k: "OUT_OF_STOCK" as const, label: "Sold out", v: s?.outOfStock, c: "text-pepper" },
        ].map((x) => (
          <button key={x.k} onClick={() => setFilter(x.k)} className={cn("panel p-5 text-left transition-all", filter === x.k && "!border-ink ring-1 ring-ink")}>
            <p className="t-eyebrow">{x.label}</p>
            <p className={cn("t-num mt-2 text-[34px] font-semibold leading-none", x.c)}>{x.v ?? "—"}</p>
          </button>
        ))}
      </div>
      <div className="input-group mt-6 w-full sm:w-72"><span className="input-adorn"><Icon name="search" size={16} /></span><input className="input" placeholder="Find an item" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="panel mt-4 overflow-x-auto p-2">
        {isLoading ? (
          <div className="space-y-2 p-3">{[0, 1, 2, 3].map((i) => <div key={i} className="skel h-12" />)}</div>
        ) : list.length === 0 ? (
          <Empty compact icon="box" title="Nothing here" body={filter === "all" ? "Add menu items to track stock." : "No items in this state."} />
        ) : (
          <table className="dtable">
            <thead><tr><th>Item</th><th>Status</th><th>Level</th><th>Quantity</th><th /></tr></thead>
            <tbody>{list.map((i) => <Row key={`${i.id}-${i.stockQuantity}-${i.stockStatus}`} item={i} />)}</tbody>
          </table>
        )}
      </div>
    </div>
  );
}
