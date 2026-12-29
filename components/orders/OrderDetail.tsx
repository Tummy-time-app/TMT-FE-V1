"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/features/auth/hooks";
import { useGetOrderQuery } from "@/features/orders/ordersApi";
import { useCancelOrderMutation } from "@/features/discovery/discoveryApi";
import { useGetRestaurantQuery } from "@/features/restaurants/restaurantsApi";
import { CANCELABLE_STATUSES, ORDER_JOURNEY, ORDER_STATUS_META } from "@/features/orders/statusMeta";
import type { OrderStatus } from "@/features/orders/types";
import { itemLabel, paymentLabel } from "@/features/orders/display";
import { dateTime, naira, nairaExact, shortId, timeOnly } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { cn } from "@/lib/utils/cn";
import { Icon, type IconName } from "@/components/ds/Icon";
import { Empty, Stamp } from "@/components/ds/Feedback";
import { ConfirmDialog } from "@/components/ds/Modal";
import { useToast } from "@/components/ds/Toast";
import { Avatar } from "@/components/ds/Layout";
import { RewardSummary } from "@/components/rewards/RewardSummary";
import { PaymentReceipt } from "./PaymentReceipt";
import { ReviewForm } from "./ReviewForm";

const Map = dynamic(() => import("@/components/maps/Map").then((m) => m.Map), { ssr: false, loading: () => <div className="skel h-full" /> });

const STEP_COPY: Partial<Record<OrderStatus, { title: string; body: string; icon: IconName }>> = {
  pending: { title: "Order placed", body: "Waiting for the kitchen to accept.", icon: "receipt" },
  confirmed: { title: "Kitchen accepted", body: "Your order is in the queue.", icon: "check" },
  preparing: { title: "Cooking", body: "Pots on, it’s being made fresh.", icon: "flame" },
  ready_for_pickup: { title: "Ready for pickup", body: "Packed and waiting for a rider.", icon: "bag" },
  picked_up: { title: "Picked up", body: "Your rider has it.", icon: "bike" },
  out_for_delivery: { title: "On the way", body: "Heading to you now.", icon: "navigation" },
  delivered: { title: "Delivered", body: "Enjoy every bite.", icon: "home" },
};

export function OrderDetail({ orderId }: { orderId: string }) {
  const router = useRouter();
  const toast = useToast();
  const { user, isAuthenticated, isSessionLoading } = useAuth();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const closeReceipt = useCallback(() => setReceiptOpen(false), []);

  useEffect(() => {
    if (!isSessionLoading && !isAuthenticated) router.replace(`/login?redirect=/orders/${orderId}`);
  }, [isSessionLoading, isAuthenticated, router, orderId]);

  const { data: order, isLoading, isError } = useGetOrderQuery(orderId, { skip: !isAuthenticated, pollingInterval: 15000 });
  const { data: restaurant } = useGetRestaurantQuery(order?.restaurantId ?? "", { skip: !order });
  const [cancelOrder, { isLoading: cancelling }] = useCancelOrderMutation();

  if (isSessionLoading || isLoading) {
    return (
      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="skel h-[460px] rounded-[28px]" />
        <div className="skel h-[460px] rounded-[20px]" />
      </div>
    );
  }
  if (isError || !order) {
    return <Empty icon="receipt" title="We can’t find that order" body="It may belong to another account." action={<Link href="/orders" className="btn btn-primary">Back to orders</Link>} />;
  }

  const meta = ORDER_STATUS_META[order.status];
  const stopped = order.status === "rejected" || order.status === "cancelled";
  const idx = ORDER_JOURNEY.indexOf(order.status === "rider_arrived" ? "picked_up" : order.status);
  const canCancel = CANCELABLE_STATUSES.includes(order.status);
  const vendorPos = restaurant?.lat != null && restaurant?.lng != null ? { lat: Number(restaurant.lat), lng: Number(restaurant.lng) } : null;
  const dropPos = order.deliveryLat != null && order.deliveryLng != null ? { lat: Number(order.deliveryLat), lng: Number(order.deliveryLng) } : null;
  let riderPos: { lat: number; lng: number } | null = null;
  if (vendorPos && dropPos && idx >= ORDER_JOURNEY.indexOf("picked_up")) {
    const p = ORDER_JOURNEY.indexOf("picked_up");
    const d = ORDER_JOURNEY.indexOf("delivered");
    const f = Math.min(1, (idx - p) / (d - p));
    riderPos = { lat: vendorPos.lat + (dropPos.lat - vendorPos.lat) * f, lng: vendorPos.lng + (dropPos.lng - vendorPos.lng) * f };
  }
  const subtotal = order.items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);

  const doCancel = async () => {
    try {
      await cancelOrder(order.id).unwrap();
      toast.success("Order cancelled", "Your refund is on its way to where you paid from.");
      setConfirmCancel(false);
    } catch (e) {
      toast.error("Couldn’t cancel", normalizeApiError(e as never).message);
    }
  };

  return (
    <div>
      <Link href="/orders" className="mb-6 inline-flex items-center gap-1.5 text-[13px] font-semibold text-mute hover:text-ink">
        <Icon name="arrowLeft" size={15} /> All orders
      </Link>

      <div className="grid gap-8 lg:grid-cols-[1fr_400px]">
        <div className="space-y-6">
          {/* Status hero */}
          <div className={cn("grain relative overflow-hidden rounded-[28px] p-6 sm:p-8", stopped ? "bg-paper-2" : order.status === "delivered" ? "bg-leaf text-paper" : "bg-ink text-paper")}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="t-num text-[13px] opacity-60">{shortId(order.id)}</span>
              <Stamp status={order.status} live={!stopped && order.status !== "delivered"} className={stopped ? "" : "!text-palm"}>{meta?.label}</Stamp>
            </div>
            <h1 className="t-display mt-4 text-[clamp(44px,6vw,80px)]">
              {stopped ? (order.status === "cancelled" ? "Cancelled." : "Declined.") : STEP_COPY[order.status]?.title ?? meta?.label}
            </h1>
            <p className="mt-2 max-w-md text-[15.5px] opacity-75">
              {stopped ? "This order won’t be delivered. Your payment goes back to where you paid from." : STEP_COPY[order.status]?.body}
            </p>
            {!stopped && order.status !== "delivered" && order.deliveryPin && (
              <div className="mt-6 inline-flex items-center gap-4 rounded-[18px] bg-paper/10 px-5 py-3 backdrop-blur">
                <span className="text-[13px] opacity-70">Handover PIN</span>
                <span className="t-num text-[28px] font-bold tracking-[0.35em]">{order.deliveryPin}</span>
              </div>
            )}
          </div>

          {/* Map */}
          {!stopped && vendorPos && dropPos && (
            <div className="h-[320px] overflow-hidden rounded-[24px] border hairline">
              <Map
                center={riderPos ?? vendorPos}
                zoom={13}
                markers={[
                  { id: "v", kind: "vendor", ...vendorPos, label: restaurant?.name },
                  { id: "c", kind: "customer", ...dropPos, label: "You" },
                  ...(riderPos ? [{ id: "r", kind: "rider" as const, ...riderPos }] : []),
                ]}
                route={[vendorPos, dropPos]}
                height={320}
              />
            </div>
          )}

          {/* Timeline */}
          {!stopped && (
            <div className="panel p-6">
              <p className="t-eyebrow mb-5">Progress</p>
              <ol className="relative">
                {ORDER_JOURNEY.map((s, i) => {
                  const copy = STEP_COPY[s];
                  const done = i <= idx;
                  const current = i === idx;
                  return (
                    <li key={s} className="relative flex gap-4 pb-6 last:pb-0">
                      {i < ORDER_JOURNEY.length - 1 && <span className={cn("absolute left-[17px] top-9 h-[calc(100%-28px)] w-[2px]", i < idx ? "bg-ink" : "bg-paper-3")} />}
                      <span className={cn("relative z-10 grid size-9 shrink-0 place-items-center rounded-full transition-all", done ? "bg-ink text-paper" : "bg-paper-2 text-mute-2", current && "ring-4 ring-pepper/25")}>
                        <Icon name={copy?.icon ?? "check"} size={16} />
                      </span>
                      <div className="pt-1.5">
                        <p className={cn("font-semibold", !done && "text-mute-2")}>{copy?.title}</p>
                        {current && <p className="text-[13.5px] text-mute">{copy?.body}</p>}
                      </div>
                      {current && order.updatedAt && <span className="t-num ml-auto pt-1.5 text-[12.5px] text-mute">{timeOnly(order.updatedAt)}</span>}
                    </li>
                  );
                })}
              </ol>
            </div>
          )}

          {order.riderInfo?.name && (
            <div className="panel flex items-center gap-4 p-5">
              <Avatar name={order.riderInfo.name} size={48} tone="accent" />
              <div className="flex-1">
                <p className="t-eyebrow">Your rider</p>
                <p className="font-semibold">{order.riderInfo.name}</p>
                <p className="text-[13px] text-mute">{[order.riderInfo.vehicle, order.riderInfo.plateNumber].filter(Boolean).join(", ")}</p>
              </div>
              {order.riderInfo.phone && (
                <a href={`tel:${order.riderInfo.phone}`} className="btn btn-primary btn-icon" aria-label="Call rider">
                  <Icon name="phone" size={18} />
                </a>
              )}
            </div>
          )}

          {order.status === "delivered" && user && (
            <>
              <RewardSummary userId={user.id} orderId={order.id} />
              <ReviewForm restaurantId={order.restaurantId} orderId={order.id} restaurantName={restaurant?.name} />
            </>
          )}
        </div>

        {/* Receipt */}
        <aside>
          <div className="ticket sticky top-[92px] p-6 [--ticket-pad:24px]">
            <div className="flex items-center justify-between">
              <p className="t-eyebrow">Receipt</p>
              <span className="t-num text-[12px] text-mute">{dateTime(order.createdAt)}</span>
            </div>
            <Link href={`/vendors/restaurants/${order.restaurantId}`} className="mt-1 block font-display text-[22px] font-bold hover:text-pepper">
              {restaurant?.name ?? "Kitchen"}
            </Link>
            <div className="ticket-tear" />
            <ul className="space-y-2.5 text-[14px]">
              {order.items.map((i, k) => (
                <li key={k} className="flex gap-3">
                  <span className="t-num text-mute">{i.quantity}×</span>
                  <span className="flex-1">
                    {itemLabel(i)}
                    {i.specialInstructions && <span className="block text-[12.5px] text-mute">“{i.specialInstructions}”</span>}
                  </span>
                  <span className="t-num">{naira(i.unitPrice * i.quantity)}</span>
                </li>
              ))}
            </ul>
            <div className="ticket-tear" />
            <div className="space-y-1.5 text-[14px]">
              <div className="flex justify-between text-mute"><span>Items</span><span className="t-num">{naira(subtotal)}</span></div>
              {Number(order.discountAmount) > 0 && <div className="flex justify-between text-leaf"><span>Discount</span><span className="t-num">−{nairaExact(order.discountAmount)}</span></div>}
              {Number(order.deliveryFee) > 0 && <div className="flex justify-between text-mute"><span>Delivery</span><span className="t-num">{nairaExact(order.deliveryFee)}</span></div>}
              {Number(order.serviceFee) > 0 && <div className="flex justify-between text-mute"><span>Service fee</span><span className="t-num">{nairaExact(order.serviceFee)}</span></div>}
              <div className="flex justify-between text-mute"><span>Payment</span><span>{paymentLabel(order)}{order.paymentStatus ? `, ${order.paymentStatus}` : ""}</span></div>
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <span className="font-semibold">Total</span>
              <span className="t-num text-[28px] font-semibold">{nairaExact(order.totalAmount)}</span>
            </div>
            {order.deliveryAddress && (
              <>
                <div className="ticket-tear" />
                <p className="t-eyebrow">Delivering to</p>
                <p className="mt-1 text-[14px]">{order.deliveryAddress}</p>
              </>
            )}
            <div className="mt-6 flex flex-col gap-2">
              {order.paymentReference && (
                <button className="btn btn-ghost btn-block" onClick={() => setReceiptOpen(true)}>
                  <Icon name="receipt" size={16} /> Payment receipt
                </button>
              )}
              {canCancel && (
                <button className="btn btn-danger btn-block" onClick={() => setConfirmCancel(true)}>
                  Cancel order
                </button>
              )}
              <Link href="/help" className="btn btn-ghost btn-block">
                <Icon name="help" size={16} /> Get help
              </Link>
            </div>
          </div>
        </aside>
      </div>

      {order.paymentReference && (
        <PaymentReceipt order={order} reference={order.paymentReference} restaurantName={restaurant?.name ?? "Kitchen"} open={receiptOpen} onClose={closeReceipt} />
      )}
      <ConfirmDialog
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        onConfirm={doCancel}
        busy={cancelling}
        danger
        title="Cancel this order?"
        body="The kitchen hasn’t accepted it yet, so you can still cancel. Your payment goes back to where you paid from."
        confirmLabel="Yes, cancel"
      />
    </div>
  );
}
