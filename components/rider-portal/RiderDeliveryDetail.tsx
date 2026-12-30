"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/features/auth/hooks";
import { useGetRestaurantQuery } from "@/features/restaurants/restaurantsApi";
import { useCompleteDeliveryMutation, useConfirmPickupMutation, useGetDeliveryQuery, useMarkRiderArrivedMutation } from "@/features/rider/riderOrdersApi";
import { nairaExact, shortId } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { isPrepaid, itemLabel } from "@/features/orders/display";
import { storePin } from "@/lib/deliveryFee";
import { cn } from "@/lib/utils/cn";
import { Icon } from "@/components/ds/Icon";
import { Empty, Spinner } from "@/components/ds/Feedback";
import { Notice, OtpInput } from "@/components/ds/Form";
import { useToast } from "@/components/ds/Toast";

const Map = dynamic(() => import("@/components/maps/Map").then((m) => m.Map), { ssr: false, loading: () => <div className="skel h-full" /> });

const STAGES = [
  { key: "to_kitchen", label: "Go to kitchen" },
  { key: "at_kitchen", label: "Collect order" },
  { key: "to_customer", label: "Deliver" },
  { key: "done", label: "Done" },
] as const;

function stageOf(status: string) {
  if (status === "delivered") return 3;
  if (status === "picked_up" || status === "out_for_delivery") return 2;
  if (status === "rider_arrived") return 1;
  return 0;
}

export function RiderDeliveryDetail({ orderId }: { orderId: string }) {
  const { user } = useAuth();
  const toast = useToast();
  const { data: o, isLoading } = useGetDeliveryQuery(orderId, { pollingInterval: 15000 });
  const { data: r } = useGetRestaurantQuery(o?.restaurantId ?? "", { skip: !o });
  const [arrived, a] = useMarkRiderArrivedMutation();
  const [pickup, p] = useConfirmPickupMutation();
  const [deliver, d] = useCompleteDeliveryMutation();
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);

  if (isLoading) return <div className="skel h-[70vh] rounded-[24px]" />;
  if (!o) return <Empty icon="bike" title="Job not found" action={<Link href="/rider/deliveries" className="btn btn-primary">Find jobs</Link>} />;
  if (!o.riderInfo || (user && o.riderInfo.riderId && o.riderInfo.riderId !== user.id))
    return <Empty icon="lock" title="This job isn’t yours" body="Another rider accepted it." action={<Link href="/rider/deliveries" className="btn btn-primary">Find jobs</Link>} />;

  const stage = stageOf(o.status);
  const kitchen = r ? storePin(r) : null;
  const drop = o.deliveryLat != null && o.deliveryLng != null ? { lat: Number(o.deliveryLat), lng: Number(o.deliveryLng) } : null;
  const target = stage < 2 ? kitchen : drop;
  // Without a pin, the written address is the best there is.
  const destination = target ? `${target.lat},${target.lng}` : (stage < 2 ? r?.address : o.deliveryAddress);
  const nav = destination ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}` : null;
  const run = async (fn: () => Promise<unknown>, msg: string) => {
    try {
      await fn();
      toast.success(msg);
    } catch (e) {
      toast.error("That didn’t go through", normalizeApiError(e as never).message);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
      <div className="space-y-4">
        <div className="relative h-[min(56vh,520px)] overflow-hidden rounded-[24px] border hairline">
          {kitchen || drop ? (
            <Map
              center={(target ?? kitchen ?? drop)!}
              zoom={14}
              height="100%"
              markers={[...(kitchen ? [{ id: "k", kind: "vendor" as const, ...kitchen, label: r?.name }] : []), ...(drop ? [{ id: "c", kind: "customer" as const, ...drop, label: "Drop-off" }] : [])]}
              route={kitchen && drop ? [kitchen, drop] : undefined}
            />
          ) : (
            <div className="grid h-full place-items-center bg-paper-2 text-mute">No map for this job. Use the addresses.</div>
          )}
          {nav && stage < 3 && (
            <a href={nav} target="_blank" rel="noreferrer" className="btn btn-primary absolute bottom-4 right-4 shadow-xl"><Icon name="navigation" size={16} /> Navigate</a>
          )}
        </div>
        <div className="flex gap-1.5">
          {STAGES.map((s, i) => (
            <div key={s.key} className="flex-1">
              <div className={cn("h-1.5 rounded-full", i <= stage ? "bg-[var(--accent)]" : "bg-paper-3")} />
              <p className={cn("mt-1.5 text-[12px] font-semibold", i === stage ? "text-ink" : "text-mute-2")}>{s.label}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        <div className="ticket p-6">
          <div className="flex items-center justify-between">
            <span className="t-num text-[13px] text-mute">Job {shortId(o.id)}</span>
            {o.distanceKm != null && <span className="t-num text-[13px] font-bold">{o.distanceKm.toFixed(1)} km trip</span>}
          </div>
          {o.riderPay != null && <p className="mt-2 text-[14px]">You earn <strong className="t-num text-[17px]">{nairaExact(o.riderPay)}</strong></p>}
          <div className="mt-4 space-y-4">
            <div className={cn("flex gap-3", stage >= 2 && "opacity-50")}>
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink text-paper"><Icon name="store" size={16} /></span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{r?.name ?? "Kitchen"}</p>
                <p className="text-[13px] text-mute">{r?.address}</p>
              </div>
              {r?.phone && <a href={`tel:${r.phone}`} className="btn btn-icon btn-sm btn-soft" aria-label="Call kitchen"><Icon name="phone" size={15} /></a>}
            </div>
            <div className={cn("flex gap-3", stage < 2 && "opacity-60")}>
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--accent)] text-[var(--accent-ink)]"><Icon name="home" size={16} /></span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">Customer</p>
                <p className="text-[13px] text-mute">{o.deliveryAddress}</p>
                {drop && stage < 3 && <p className="mt-1 text-[13px]">The customer paid for delivery to the pin on the map. If they ask you to go further, contact support.</p>}
              </div>
            </div>
          </div>
          <div className="ticket-tear" />
          <ul className="space-y-1 text-[14px]">
            {o.items.map((i, k) => <li key={k} className="flex gap-2"><span className="t-num w-7 font-bold">{i.quantity}×</span>{itemLabel(i)}</li>)}
          </ul>
          <div className={cn("mt-4 rounded-[14px] p-3 text-[14px]", isPrepaid(o) ? "bg-paper-2" : "bg-palm/20")}>
            {isPrepaid(o) ? "Prepaid. Nothing to collect." : "This order hasn’t been paid for. Don’t deliver it or take cash. Contact support."}
          </div>
        </div>

        {(isPrepaid(o) || stage === 3) && <div className="panel p-6">
          {stage === 0 && (
            <>
              <p className="font-display text-[22px] font-bold">Head to {r?.name ?? "the kitchen"}.</p>
              <p className="mt-1 text-[14px] text-mute">Tap below when you’re at the counter.</p>
              <button className="btn btn-accent btn-lg btn-block mt-5" disabled={a.isLoading} onClick={() => run(() => arrived({ id: o.id }).unwrap(), "Kitchen notified")}>{a.isLoading ? <Spinner size={16} /> : "I’ve arrived"}</button>
            </>
          )}
          {stage === 1 && (
            <>
              <p className="font-display text-[22px] font-bold">Check the bag.</p>
              <p className="mt-1 text-[14px] text-mute">Make sure every item above is there and sealed.</p>
              <button className="btn btn-accent btn-lg btn-block mt-5" disabled={p.isLoading || o.status !== "rider_arrived"} onClick={() => run(() => pickup({ id: o.id }).unwrap(), "Picked up. Off you go!")}>{p.isLoading ? <Spinner size={16} /> : "Picked up"}</button>
            </>
          )}
          {stage === 2 && (
            <>
              <p className="font-display text-[22px] font-bold">Ask for the PIN.</p>
              <p className="mt-1 text-[14px] text-mute">The customer has a 4-digit handover PIN on their order page.</p>
              <div className="mt-5"><OtpInput length={4} value={pin} onChange={(v) => { setPin(v); setPinError(null); }} invalid={!!pinError} autoFocus={false} /></div>
              {pinError && <Notice tone="error" className="mt-3">{pinError}</Notice>}
              <button
                className="btn btn-accent btn-lg btn-block mt-5"
                disabled={pin.length < 4 || d.isLoading}
                onClick={async () => {
                  try {
                    await deliver({ id: o.id, pin }).unwrap();
                    toast.success("Delivered!", "Nice work.");
                  } catch (e) {
                    setPinError(normalizeApiError(e as never).message);
                  }
                }}
              >
                {d.isLoading ? <Spinner size={16} /> : "Complete delivery"}
              </button>
            </>
          )}
          {stage === 3 && (
            <div className="text-center">
              <span className="mx-auto grid size-16 place-items-center rounded-full bg-[var(--accent)] text-[var(--accent-ink)]"><Icon name="check" size={28} strokeWidth={2.6} /></span>
              <p className="t-display mt-4 text-[36px]">Delivered.</p>
              <Link href="/rider/deliveries" className="btn btn-primary mt-5">Find the next job</Link>
            </div>
          )}
        </div>}
      </div>
    </div>
  );
}
