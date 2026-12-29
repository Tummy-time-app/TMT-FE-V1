"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  useAcceptOrderMutation,
  useGetVendorOrdersQuery,
  useHandoverOrderMutation,
  useMarkOrderReadyMutation,
  useRejectOrderMutation,
} from "@/features/vendor/vendorOrdersApi";
import type { VendorOrderTab } from "@/features/vendor/types";
import type { Order } from "@/features/orders/types";
import { ORDER_STATUS_META } from "@/features/orders/statusMeta";
import { isPrepaid, itemLabel, paymentLabel, storeAmount } from "@/features/orders/display";
import { dateTime, nairaExact, relativeTime, shortId, timeOnly } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { cn } from "@/lib/utils/cn";
import { Icon } from "@/components/ds/Icon";
import { Empty, Spinner, Stamp } from "@/components/ds/Feedback";
import { Modal } from "@/components/ds/Modal";
import { Select, TextArea } from "@/components/ds/Form";
import { useToast } from "@/components/ds/Toast";
import { useVendorGuard } from "./useVendorGuard";

const LIVE: { id: VendorOrderTab; label: string; hint: string }[] = [
  { id: "new", label: "New", hint: "Accept or decline" },
  { id: "preparing", label: "Cooking", hint: "Mark ready when packed" },
  { id: "ready", label: "Ready", hint: "Hand over once a rider accepts" },
];
const PAST: { id: VendorOrderTab; label: string }[] = [
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
];
/** Values are order-service's rejection_reason enum. */
const REASONS = [
  { value: "out_of_stock", label: "Out of stock" },
  { value: "too_busy", label: "Store too busy" },
  { value: "store_closing", label: "Closing soon" },
  { value: "technical_problem", label: "Technical problem" },
  { value: "other", label: "Other" },
];
const PREP = [10, 15, 20, 30, 45];

function useAge(iso?: string) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);
  return iso ? Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000)) : 0;
}

function Ticket({ order, storeId, tab }: { order: Order; storeId: string; tab: VendorOrderTab }) {
  const toast = useToast();
  const [accept, a] = useAcceptOrderMutation();
  const [ready, r] = useMarkOrderReadyMutation();
  const [handover, h] = useHandoverOrderMutation();
  const [reject, rj] = useRejectOrderMutation();
  const [prep, setPrep] = useState<number | null>(null);
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState(REASONS[0].value);
  const [note, setNote] = useState("");
  const { canWorkOrders } = useVendorGuard();
  const actionable = canWorkOrders && isPrepaid(order);
  const age = useAge(order.createdAt);
  const urgent = tab === "new" && age >= 5;

  const run = async (fn: () => Promise<unknown>, msg: string) => {
    try {
      await fn();
      toast.success(msg);
    } catch (e) {
      toast.error("That didn’t go through", normalizeApiError(e as never).message);
    }
  };

  return (
    <article className={cn("ticket reveal p-4", urgent && "ring-2 ring-pepper")} data-shown>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="t-num text-[15px] font-bold">{shortId(order.id)}</p>
          <p className={cn("t-num text-[12px]", urgent ? "font-semibold text-pepper" : "text-mute")}>
            {order.createdAt ? `${timeOnly(order.createdAt)}, ${age} min ago` : ""}
          </p>
        </div>
        <span className="text-right"><span className="t-num block text-[16px] font-semibold">{nairaExact(storeAmount(order))}</span><span className="text-[12px] text-mute">Food</span></span>
      </div>
      <div className="ticket-tear" />
      <ul className="space-y-1.5 text-[14px]">
        {order.items.map((it, i) => (
          <li key={i} className="flex gap-2">
            <span className="t-num w-7 shrink-0 font-bold">{it.quantity}×</span>
            <span className="flex-1">
              {itemLabel(it)}
              {it.specialInstructions && <span className="block text-[12.5px] text-pepper">“{it.specialInstructions}”</span>}
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex items-center gap-2 text-[12px] text-mute">
        <Icon name={isPrepaid(order) ? "wallet" : "alert"} size={13} />
        {paymentLabel(order)}
        {order.riderInfo?.name && <><Icon name="bike" size={13} className="ml-2" /> {order.riderInfo.name}</>}
      </div>

      {!isPrepaid(order) && (
        <p className="mt-3 rounded-[12px] bg-palm/20 p-3 text-[13px]">This order hasn’t been paid for. Don’t prepare or hand it over.</p>
      )}
      {tab === "new" && canWorkOrders && !isPrepaid(order) && (
        <button className="btn btn-ghost btn-sm btn-block mt-3" onClick={() => setDeclining(true)}>Decline</button>
      )}
      {tab === "new" && actionable && (
        <div className="mt-4 space-y-2">
          <div className="flex flex-wrap gap-1">
            {PREP.map((p) => (
              <button key={p} onClick={() => setPrep(prep === p ? null : p)} className="chip !h-7 !px-2.5 !text-[12px]" data-active={prep === p || undefined}>{p}m</button>
            ))}
          </div>
          <div className="flex gap-2">
            <button className="btn btn-ghost btn-sm" onClick={() => setDeclining(true)}>Decline</button>
            <button className="btn btn-accent btn-sm flex-1" disabled={a.isLoading} onClick={() => run(() => accept({ id: order.id, restaurantId: storeId, estimatedPrepTime: prep ?? undefined }).unwrap(), "Order accepted")}>
              {a.isLoading ? <Spinner size={14} /> : <>Accept{prep ? ` (${prep} min)` : ""}</>}
            </button>
          </div>
        </div>
      )}
      {tab === "preparing" && actionable && (
        <button className="btn btn-primary btn-sm btn-block mt-4" disabled={r.isLoading} onClick={() => run(() => ready({ id: order.id, restaurantId: storeId }).unwrap(), "Marked ready")}>
          {r.isLoading ? <Spinner size={14} /> : <><Icon name="bag" size={15} /> Packed & ready</>}
        </button>
      )}
      {tab === "ready" && isPrepaid(order) && !order.riderInfo && (
        <p className="mt-4 flex items-center gap-2 rounded-[12px] bg-paper-2 p-3 text-[13px] text-mute"><Icon name="clock" size={15} /> Waiting for a rider to accept. Keep the order until then.</p>
      )}
      {tab === "ready" && actionable && order.riderInfo && (
        <button className="btn btn-primary btn-sm btn-block mt-4" disabled={h.isLoading} onClick={() => run(() => handover({ id: order.id, restaurantId: storeId }).unwrap(), "Handed to rider")}>
          {h.isLoading ? <Spinner size={14} /> : <><Icon name="bike" size={15} /> Handed to rider</>}
        </button>
      )}

      <Modal
        open={declining}
        onClose={() => setDeclining(false)}
        size="sm"
        eyebrow={`Order ${shortId(order.id)}`}
        title="Decline this order?"
        footer={
          <button
            className="btn btn-danger btn-block"
            disabled={rj.isLoading}
            onClick={() => run(async () => { await reject({ id: order.id, restaurantId: storeId, rejectionReason: reason, rejectionNote: note || undefined }).unwrap(); setDeclining(false); }, "Order declined")}
          >
            {rj.isLoading ? <Spinner size={16} /> : "Decline order"}
          </button>
        }
      >
        <div className="space-y-4">
          <Select label="Reason" value={reason} onChange={(e) => setReason(e.target.value)}>{REASONS.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}</Select>
          <TextArea label="Note to customer (optional)" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
          <p className="text-[13px] text-mute">{isPrepaid(order) ? "The customer is notified and their payment is refunded." : "The customer is notified."}</p>
        </div>
      </Modal>
    </article>
  );
}

function Column({ storeId, tab, label, hint }: { storeId: string; tab: VendorOrderTab; label: string; hint: string }) {
  const { data = [], isLoading } = useGetVendorOrdersQuery({ restaurantId: storeId, tab }, { pollingInterval: 15000 });
  const prev = useRef<number | null>(null);
  const toast = useToast();
  useEffect(() => {
    if (tab === "new" && prev.current !== null && data.length > prev.current) toast.success("New order in", `${data.length - prev.current} waiting for you`);
    prev.current = data.length;
  }, [data.length, tab, toast]);

  return (
    <section className={cn("flex min-h-[60vh] flex-col rounded-[24px] p-3", tab === "new" ? "bg-[var(--accent-soft)]" : "bg-paper-2")}>
      <header className="flex items-center justify-between px-2 pb-3 pt-1">
        <div>
          <h2 className="flex items-center gap-2 font-display text-[19px] font-bold">
            {label} <span className="t-num grid min-w-6 place-items-center rounded-full bg-ink px-1.5 text-[12px] text-paper">{data.length}</span>
          </h2>
          <p className="text-[12px] text-mute">{hint}</p>
        </div>
        {tab === "new" && data.length > 0 && <span className="stamp stamp-dot stamp-live text-pepper">Live</span>}
      </header>
      <div className="flex-1 space-y-3">
        {isLoading ? (
          [0, 1].map((i) => <div key={i} className="skel h-40 rounded-[18px]" />)
        ) : data.length === 0 ? (
          <p className="grid h-32 place-items-center rounded-[18px] border-2 border-dashed border-paper-3 text-[13px] text-mute">Nothing here</p>
        ) : (
          data.map((o) => <Ticket key={o.id} order={o} storeId={storeId} tab={tab} />)
        )}
      </div>
    </section>
  );
}

function History({ storeId, tab }: { storeId: string; tab: VendorOrderTab }) {
  const { data = [], isLoading } = useGetVendorOrdersQuery({ restaurantId: storeId, tab });
  if (isLoading) return <div className="skel h-64 rounded-[20px]" />;
  if (!data.length) return <Empty icon="receipt" title={`No ${tab} orders`} body="They’ll be listed here." />;
  return (
    <div className="panel overflow-x-auto p-2">
      <table className="dtable">
        <thead><tr><th>Order</th><th>When</th><th>Items</th><th>Payment</th><th>Status</th><th className="text-right">Food sales</th></tr></thead>
        <tbody>
          {data.map((o) => (
            <tr key={o.id}>
              <td className="t-num font-semibold">{shortId(o.id)}</td>
              <td className="text-mute" title={o.createdAt ? dateTime(o.createdAt) : ""}>{o.createdAt ? relativeTime(o.createdAt) : "-"}</td>
              <td className="max-w-[280px] truncate">{o.items.map((i) => `${i.quantity}× ${itemLabel(i)}`).join(", ")}</td>
              <td className="text-mute">{paymentLabel(o)}</td>
              <td><Stamp status={o.status}>{ORDER_STATUS_META[o.status]?.label}</Stamp></td>
              <td className="t-num text-right font-semibold">{nairaExact(storeAmount(o))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Live kitchen board (New → Cooking → Ready) plus order history. */
export function StoreOrders({ storeId }: { storeId: string }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const tab = params.get("tab");
  const past = PAST.find((p) => p.id === tab);
  const go = (t?: string) => router.replace(t ? `${pathname}?tab=${t}` : pathname, { scroll: false });

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="t-display text-[clamp(32px,4vw,48px)]">{past ? `${past.label} orders` : "Order board"}</h1>
        <div className="tabs">
          <button data-active={!past || undefined} onClick={() => go()}>Live</button>
          {PAST.map((p) => <button key={p.id} data-active={past?.id === p.id || undefined} onClick={() => go(p.id)}>{p.label}</button>)}
        </div>
      </div>
      {past ? (
        <History storeId={storeId} tab={past.id} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          {LIVE.map((c) => <Column key={c.id} storeId={storeId} tab={c.id} label={c.label} hint={c.hint} />)}
        </div>
      )}
    </div>
  );
}
