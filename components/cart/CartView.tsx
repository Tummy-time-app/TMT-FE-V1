"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/features/auth/hooks";
import { useProfile } from "@/lib/ProfileContext";
import { useCart } from "@/lib/CartContext";
import { useMounted } from "@/lib/useMounted";
import { useCreateOrderMutation } from "@/features/orders/ordersApi";
import type { PaymentMethod } from "@/features/orders/types";
import { useGetWalletQuery } from "@/features/rewards/rewardsApi";
import { computeCashback } from "@/features/rewards/constants";
import { useCheckCoverageMutation, useListAddressesQuery, type CoverageResult } from "@/features/discovery/discoveryApi";
import { naira } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { cn } from "@/lib/utils/cn";
import { Icon } from "@/components/ds/Icon";
import { Empty, Spinner } from "@/components/ds/Feedback";
import { Notice } from "@/components/ds/Form";
import { Stepper } from "@/components/ds/Stepper";
import { Cover } from "@/components/discovery/Cover";
import { LocationSheet } from "@/components/shell/LocationSheet";

export function CartView() {
  const mounted = useMounted();
  const { cart, changeQty, removeItem, updateNote, clearCart, cartTotal, cartCount } = useCart();
  const { user, isAuthenticated } = useAuth();
  const { profile, updateProfile } = useProfile();
  const [createOrder, { isLoading: placing }] = useCreateOrderMutation();
  const { data: wallet } = useGetWalletQuery(user?.id ?? "", { skip: !user });
  const { data: addresses = [] } = useListAddressesQuery(undefined, { skip: !isAuthenticated });
  const [checkCoverage, { isLoading: checking }] = useCheckCoverageMutation();
  const [rawCoverage, setCoverage] = useState<CoverageResult | null>(null);
  const [payment, setPayment] = useState<PaymentMethod>("pay_on_delivery");
  const [error, setError] = useState<string | null>(null);
  const [placed, setPlaced] = useState<{ id: string; total: number } | null>(null);
  const [locOpen, setLocOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<string | null>(null);

  const balance = Number(wallet?.balance ?? 0);
  const canWallet = balance >= cartTotal;
  const cashback = computeCashback(cartTotal);
  const addr = profile.address;

  // Pick the default saved address if the session has none yet.
  useEffect(() => {
    if (!addr.line1 && addresses.length) {
      const d = addresses.find((a) => a.isDefault) ?? addresses[0];
      updateProfile({
        // Saved addresses carry no city field; leave it blank rather than passing the landmark off as one.
        address: { label: "Other", line1: d.address, city: "", lat: d.latitude ? Number(d.latitude) : undefined, lng: d.longitude ? Number(d.longitude) : undefined },
      });
    }
  }, [addresses, addr.line1, updateProfile]);

  useEffect(() => {
    if (!addr.line1) return;
    checkCoverage({ latitude: addr.lat ?? null, longitude: addr.lng ?? null, city: addr.city || null })
      .unwrap()
      .then(setCoverage)
      .catch(() => setCoverage(null));
  }, [addr.line1, addr.lat, addr.lng, addr.city, checkCoverage]);

  const coverage = addr.line1 ? rawCoverage : null;
  const blocked = coverage && !coverage.deliverable;

  const placeOrder = async () => {
    if (!isAuthenticated || !user) return setError("Sign in to place your order.");
    if (!cart.restaurantId) return;
    if (!addr.line1) return setError("Add a delivery address first.");
    setError(null);
    try {
      const order = await createOrder({
        customerId: user.id,
        restaurantId: cart.restaurantId,
        items: cart.entries.map((e) => ({ menuItemId: e.item.baseId ?? e.item.id, name: e.note ? `${e.item.name} (${e.note})` : e.item.name, quantity: e.qty, unitPrice: Number(e.item.price) })),
        totalAmount: cartTotal,
        paymentMethod: payment,
        deliveryAddress: addr.city ? `${addr.line1}, ${addr.city}` : addr.line1,
        deliveryLat: addr.lat,
        deliveryLng: addr.lng,
      }).unwrap();
      setPlaced({ id: order.id, total: cartTotal });
      clearCart();
    } catch (err) {
      setError(normalizeApiError(err as never).message);
    }
  };

  if (!mounted) return <div className="skel h-96" />;

  if (placed) {
    return (
      <div className="mx-auto max-w-md py-10 text-center" style={{ animation: "rise .8s var(--ease-out-expo) both" }}>
        <div className="mx-auto grid size-20 place-items-center rounded-full bg-leaf text-paper" style={{ animation: "rise .6s var(--ease-spring) both" }}>
          <Icon name="check" size={36} strokeWidth={2.4} />
        </div>
        <h1 className="t-display mt-8 text-[64px]">
          It’s <span className="t-serif font-normal text-pepper">cooking.</span>
        </h1>
        <p className="mt-4 text-mute">The kitchen has your order. We’ll show you every step — and your handover PIN — on the tracking page.</p>
        <div className="ticket mx-auto mt-8 max-w-sm p-5 text-left [--ticket-pad:20px]">
          <div className="flex justify-between">
            <span className="t-eyebrow">Order total</span>
            <span className="t-num font-semibold">{naira(placed.total)}</span>
          </div>
          <div className="mt-2 flex justify-between">
            <span className="t-eyebrow">Cashback on delivery</span>
            <span className="t-num font-semibold text-leaf-bright">+{naira(computeCashback(placed.total))}</span>
          </div>
        </div>
        <div className="mt-8 flex justify-center gap-2">
          <Link href={`/orders/${placed.id}`} className="btn btn-accent btn-lg">
            Track order <Icon name="arrowRight" size={17} />
          </Link>
          <Link href="/" className="btn btn-ghost btn-lg">Home</Link>
        </div>
      </div>
    );
  }

  if (cartCount === 0) {
    return (
      <Empty
        icon="bag"
        title="Your bag is empty"
        body="Nothing in here yet — the good stuff is a search away."
        action={
          <>
            <Link href="/vendors/restaurants" className="btn btn-primary">Browse kitchens</Link>
            <Link href="/foods" className="btn btn-ghost">Explore dishes</Link>
          </>
        }
      />
    );
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_400px]">
      <div>
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <p className="t-eyebrow">Checkout</p>
            <h1 className="mt-2 text-[44px] sm:text-[56px]">Your bag</h1>
            <Link href={`/vendors/restaurants/${cart.restaurantId}`} className="mt-2 inline-flex items-center gap-1.5 text-[14px] font-semibold text-mute hover:text-ink">
              <Icon name="store" size={15} /> {cart.restaurantName} <Icon name="arrowUpRight" size={14} />
            </Link>
          </div>
          <button onClick={clearCart} className="btn btn-danger btn-sm">Clear bag</button>
        </div>

        <ul className="divide-y divide-[var(--hair)] border-y hairline">
          {cart.entries.map((e) => (
            <li key={e.item.id} className="py-5">
              <div className="flex items-center gap-4">
                <Cover src={e.item.imageUrl} name={e.item.name} className="size-20 shrink-0" rounded="rounded-[16px]" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{e.item.name}</p>
                  <p className="t-num text-[13.5px] text-mute">{naira(e.item.price)} each</p>
                  {editingNote === e.item.id ? (
                    <input
                      autoFocus
                      defaultValue={e.note}
                      onBlur={(ev) => {
                        updateNote(e.item.id, ev.target.value);
                        setEditingNote(null);
                      }}
                      onKeyDown={(ev) => ev.key === "Enter" && (ev.target as HTMLInputElement).blur()}
                      className="input mt-2 !h-9 !text-[13.5px]"
                      placeholder="Note for the kitchen"
                    />
                  ) : (
                    <button onClick={() => setEditingNote(e.item.id)} className="mt-1.5 inline-flex items-center gap-1 text-[12.5px] font-semibold text-mute hover:text-ink">
                      <Icon name="edit" size={13} /> {e.note ? `“${e.note}”` : "Add note"}
                    </button>
                  )}
                </div>
                <div className="flex flex-col items-end gap-2">
                  <span className="t-num font-semibold">{naira(Number(e.item.price) * e.qty)}</span>
                  <Stepper size="sm" value={e.qty} onChange={(n) => (n === 0 ? removeItem(e.item.id) : changeQty(e.item.id, n - e.qty))} />
                </div>
              </div>
            </li>
          ))}
        </ul>

        <section className="mt-10">
          <h2 className="text-[24px]">Deliver to</h2>
          <button onClick={() => setLocOpen(true)} className="mt-4 flex w-full items-center gap-4 rounded-[20px] border hairline bg-chalk p-4 text-left transition-colors hover:border-ink">
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-pepper text-white">
              <Icon name="pin" size={20} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{addr.line1 || "Choose a delivery address"}</span>
              <span className="block text-[13.5px] text-mute">
                {checking ? "Checking coverage…" : coverage ? coverage.message : addr.city || "Saved places, a pin or your current location"}
              </span>
            </span>
            {coverage && <span className={cn("stamp stamp-dot", coverage.deliverable ? "text-leaf-bright" : "text-pepper")}>{coverage.deliverable ? "Covered" : "Not covered"}</span>}
            <Icon name="chevronRight" size={18} className="text-mute" />
          </button>
        </section>

        <section className="mt-10">
          <h2 className="text-[24px]">Pay with</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {[
              { k: "pay_on_delivery" as const, t: "Pay on delivery", s: "Cash or transfer to the rider", icon: "bike" as const, ok: true },
              { k: "wallet" as const, t: "TummyTime wallet", s: isAuthenticated ? `Balance ${naira(balance)}` : "Sign in to use your wallet", icon: "wallet" as const, ok: canWallet },
            ].map((p) => (
              <button
                key={p.k}
                disabled={!p.ok}
                onClick={() => setPayment(p.k)}
                className={cn(
                  "relative flex items-center gap-3 rounded-[18px] border p-4 text-left transition-all",
                  payment === p.k ? "border-ink bg-ink text-paper" : "hairline bg-chalk hover:border-ink",
                  !p.ok && "opacity-50",
                )}
              >
                <span className={cn("grid size-10 place-items-center rounded-full", payment === p.k ? "bg-paper/10" : "bg-paper-2")}>
                  <Icon name={p.icon} size={18} />
                </span>
                <span>
                  <span className="block font-semibold">{p.t}</span>
                  <span className={cn("block text-[13px]", payment === p.k ? "text-paper/60" : "text-mute")}>{p.k === "wallet" && !canWallet && isAuthenticated ? `Top up ${naira(cartTotal - balance)} more` : p.s}</span>
                </span>
                {payment === p.k && <Icon name="check" size={18} className="ml-auto" strokeWidth={2.4} />}
              </button>
            ))}
          </div>
          {isAuthenticated && !canWallet && (
            <Link href="/wallet" className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold t-link">
              Top up your wallet <Icon name="arrowRight" size={14} />
            </Link>
          )}
        </section>
      </div>

      <aside>
        <div className="ticket sticky top-[92px] p-6 [--ticket-pad:24px]">
          <p className="t-eyebrow">Receipt</p>
          <p className="mt-1 font-display text-[22px] font-bold">{cart.restaurantName}</p>
          <div className="ticket-tear" />
          <div className="space-y-2 text-[14px]">
            {cart.entries.map((e) => (
              <div key={e.item.id} className="flex gap-3">
                <span className="t-num text-mute">{e.qty}×</span>
                <span className="flex-1 truncate">{e.item.name}</span>
                <span className="t-num">{naira(Number(e.item.price) * e.qty)}</span>
              </div>
            ))}
          </div>
          <div className="ticket-tear" />
          <div className="flex items-baseline justify-between">
            <span className="font-semibold">Total</span>
            <span className="t-num text-[30px] font-semibold tracking-tight">{naira(cartTotal)}</span>
          </div>
          <div className="mt-3 flex items-center justify-between rounded-[12px] bg-leaf-soft px-3 py-2 text-[13px] text-leaf">
            <span className="flex items-center gap-1.5"><Icon name="gift" size={15} /> Cashback when delivered</span>
            <span className="t-num font-semibold">+{naira(cashback)}</span>
          </div>
          {error && <Notice tone="error" className="mt-4">{error}</Notice>}
          {blocked && <Notice tone="warn" className="mt-4">{coverage?.message}</Notice>}
          {isAuthenticated ? (
            <button onClick={placeOrder} disabled={placing || !!blocked || !addr.line1} className="btn btn-accent btn-lg btn-block mt-5">
              {placing ? <Spinner size={18} /> : (<>Place order · <span className="t-num">{naira(cartTotal)}</span></>)}
            </button>
          ) : (
            <Link href="/login?redirect=/cart" className="btn btn-primary btn-lg btn-block mt-5">
              Sign in to order
            </Link>
          )}
          <p className="mt-3 flex items-center justify-center gap-1.5 text-[12px] text-mute">
            <Icon name="lock" size={13} /> You’ll get a 4-digit PIN to hand to your rider
          </p>
        </div>
      </aside>

      <LocationSheet open={locOpen} onClose={() => setLocOpen(false)} />
    </div>
  );
}
