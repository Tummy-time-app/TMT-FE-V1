"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/features/auth/hooks";
import { useProfile } from "@/lib/ProfileContext";
import { toCartLines } from "@/lib/bagLine";
import { useCart } from "@/lib/CartContext";
import { useMounted } from "@/lib/useMounted";
import { useCheckoutMutation, useReconcilePaymentMutation, useSaveCartMutation } from "@/features/checkout/checkoutApi";
import type { CartInput, CheckoutMethod, CheckoutResult, Quote } from "@/features/checkout/types";
import type { Order } from "@/features/orders/types";
import { useGetWalletQuery } from "@/features/rewards/rewardsApi";
import { useCheckCoverageMutation, useListAddressesQuery, type CoverageResult } from "@/features/discovery/discoveryApi";
import { naira, nairaExact } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { cn } from "@/lib/utils/cn";
import { goToGateway, loadPendingPayment, paymentFailureMessage, savePendingPayment, type PendingPayment } from "@/lib/pendingPayment";
import { Icon } from "@/components/ds/Icon";
import { Empty, Spinner } from "@/components/ds/Feedback";
import { Notice } from "@/components/ds/Form";
import { Stepper } from "@/components/ds/Stepper";
import { Cover } from "@/components/discovery/Cover";
import { LocationSheet } from "@/components/shell/LocationSheet";
import { PendingPaymentPanel } from "@/components/payments/PendingPaymentPanel";

type PayWith = "wallet" | "card" | "bank_transfer";

const QUOTE_DELAY_MS = 400;

/** Why this quote can't be ordered yet, or null when it can. */
function quoteProblem(quote: Quote): string | null {
  if (!quote.restaurant.isOpen) return "This kitchen is closed right now. Your bag will be here when it opens.";
  if (quote.deliveryProblem) return quote.deliveryProblem.message;
  if (quote.zoneStatus !== "active") return "Delivery to this area is paused right now.";
  if (quote.unavailableItems.length) return `No longer available: ${quote.unavailableItems.join(", ")}. Remove to continue.`;
  if (quote.pricing.minimumOrderShortfall > 0)
    return `Add ${nairaExact(quote.pricing.minimumOrderShortfall)} more to reach this kitchen’s ${naira(quote.pricing.minimumOrder)} minimum.`;
  return null;
}

export function CartView() {
  const mounted = useMounted();
  const { cart, changeQty, removeItem, updateNote, clearCart, cartTotal, cartCount } = useCart();
  const { user, isAuthenticated } = useAuth();
  const { profile, updateProfile } = useProfile();
  const [saveCart] = useSaveCartMutation();
  const [checkout] = useCheckoutMutation();
  const [reconcile] = useReconcilePaymentMutation();
  const { data: wallet } = useGetWalletQuery(user?.id ?? "", { skip: !user });
  const { data: addresses = [] } = useListAddressesQuery(undefined, { skip: !isAuthenticated });
  const [checkCoverage, { isLoading: checking }] = useCheckCoverageMutation();
  const [placing, setPlacing] = useState(false);
  const [rawCoverage, setCoverage] = useState<CoverageResult | null>(null);
  const [coverageFailed, setCoverageFailed] = useState(false);
  const [picked, setPicked] = useState<PayWith | null>(null);
  const [useBalance, setUseBalance] = useState(false);
  const [promoInput, setPromoInput] = useState("");
  const [promoCode, setPromoCode] = useState<string | null>(null);
  const [quoted, setQuoted] = useState<{ key: string; quote?: Quote; error?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [placed, setPlaced] = useState<Order | null>(null);
  const [startedPayment, setStartedPayment] = useState<PendingPayment | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const attemptKey = useRef<string | null>(null);
  const [locOpen, setLocOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<string | null>(null);

  const balance = Number(wallet?.balance ?? 0);
  const addr = profile.address;
  const userId = user?.id;

  // A payment started earlier (reload, or back from the gateway's page) resumes here.
  const resumed = useMemo(() => (mounted && userId ? loadPendingPayment("order", userId) : null), [mounted, userId]);
  const pending = startedPayment ?? (dismissed ? null : resumed);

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

  const runCoverage = useCallback(() => {
    if (!addr.line1) return;
    checkCoverage({ latitude: addr.lat ?? null, longitude: addr.lng ?? null, city: addr.city || null })
      .unwrap()
      .then((c) => {
        setCoverage(c);
        setCoverageFailed(false);
      })
      .catch(() => {
        setCoverage(null);
        setCoverageFailed(true);
      });
  }, [addr.line1, addr.lat, addr.lng, addr.city, checkCoverage]);
  useEffect(runCoverage, [runCoverage]);

  const coverage = addr.line1 ? rawCoverage : null;
  // Without a zone the server can't tell the delivery fee or that the store is in the same state.
  const covered = !!coverage?.deliverable;
  const blocked = coverage && !covered;
  const zoneId = coverage?.deliverable ? (coverage.zone?.id ?? null) : null;
  const deliveryAddress = addr.city ? `${addr.line1}, ${addr.city}` : addr.line1;

  const cartInput = useMemo<CartInput | null>(
    () =>
      cart.restaurantId
        ? {
            restaurantId: cart.restaurantId,
            items: toCartLines(cart.entries),
            promoCode,
            zoneId,
            latitude: addr.lat ?? null,
            longitude: addr.lng ?? null,
            deliveryAddress: deliveryAddress || null,
            replaceCart: true,
          }
        : null,
    [cart, promoCode, zoneId, addr.lat, addr.lng, deliveryAddress],
  );
  const preview = useMemo(() => cart.entries.map((e) => ({ name: e.item.name, unitPrice: Number(e.item.price) })), [cart]);
  const cartKey = useMemo(() => JSON.stringify(cartInput), [cartInput]);

  // Every change to the bag is re-priced by the server; stale answers are ignored.
  const latestKey = useRef(cartKey);
  const fetchQuote = useCallback(
    async (input: CartInput, key: string) => {
      const result = await saveCart({ cart: input, preview })
        .unwrap()
        .then((quote) => ({ key, quote }))
        .catch((e) => ({ key, error: normalizeApiError(e as never).message }));
      if (latestKey.current === key) setQuoted(result);
      return result;
    },
    [saveCart, preview],
  );
  useEffect(() => {
    latestKey.current = cartKey;
    attemptKey.current = null;
    if (!isAuthenticated || !cartInput || pending) return;
    const t = setTimeout(() => void fetchQuote(cartInput, cartKey), QUOTE_DELAY_MS);
    return () => clearTimeout(t);
  }, [isAuthenticated, cartInput, cartKey, pending, fetchQuote]);

  const current = quoted?.key === cartKey ? quoted : null;
  const quote = current?.quote ?? null;
  const total = quote?.pricing.totalAmount ?? null;
  const canWallet = total !== null && balance >= total;
  const payWith: PayWith = picked === "wallet" && !canWallet ? "card" : (picked ?? (canWallet ? "wallet" : "card"));
  const canSplit = total !== null && balance > 0 && balance < total;
  const split = canSplit && useBalance && payWith !== "wallet";
  const gatewayAmount = total === null ? 0 : payWith === "wallet" ? 0 : split ? total - balance : total;
  const problem = quote ? quoteProblem(quote) : null;
  const needsPin = quote?.deliveryProblem?.code === "LOCATION_REQUIRED";
  const deliversHere = covered && !quote?.deliveryProblem;

  const setPending = (p: PendingPayment | null) => {
    savePendingPayment("order", p);
    setStartedPayment(p);
    setDismissed(!p);
  };

  /** Moves on from a payment once it has an outcome. Leaves it alone while it is pending. */
  const settle = ({ payment, order }: Pick<CheckoutResult, "payment" | "order">) => {
    if (payment.status === "pending" || payment.status === "processing") return;
    setPending(null);
    if (order) {
      setPlaced(order);
      setPromoCode(null);
      clearCart();
    } else {
      setError(paymentFailureMessage(payment.failureReason));
    }
  };

  const placeOrder = async () => {
    if (!user || !cartInput || !quote || total === null) return;
    if (!addr.line1) return setError("Add a delivery address first.");
    setError(null);
    setPlacing(true);
    try {
      // Save again so the server charges exactly this bag, even if another tab changed it.
      const fresh = await fetchQuote(cartInput, cartKey);
      if (!("quote" in fresh)) return setError(fresh.error);
      if (fresh.quote.pricing.totalAmount !== total) {
        return setError(`The total is now ${nairaExact(fresh.quote.pricing.totalAmount)}. Check it and place your order again.`);
      }

      const base: CheckoutMethod = payWith;
      const paymentMethod: CheckoutMethod = !split ? base : base === "card" ? "wallet_plus_card" : "wallet_plus_transfer";
      // The same key is reused after a lost connection, so a retry can't charge twice.
      attemptKey.current ??= crypto.randomUUID();
      const result = await checkout({
        userId: user.id,
        paymentMethod,
        expectedTotal: total,
        deliveryAddress,
        walletAmount: split ? balance : undefined,
        idempotencyKey: attemptKey.current,
      }).unwrap();

      attemptKey.current = null;
      if (result.payment.status === "pending" || result.payment.status === "processing") {
        setPending({
          userId: user.id,
          reference: result.payment.reference,
          amount: Number(result.payment.gatewayPortion),
          virtualAccount: result.virtualAccount,
          authorizationUrl: result.authorizationUrl,
        });
        if (result.authorizationUrl) goToGateway(result.authorizationUrl);
      } else {
        settle(result);
      }
    } catch (e) {
      const err = normalizeApiError(e as never);
      if (typeof err.status === "number") attemptKey.current = null;
      const declined = (e as { data?: Partial<CheckoutResult> }).data?.payment;
      setError(declined ? paymentFailureMessage(declined.failureReason) : err.message);
    } finally {
      setPlacing(false);
    }
  };

  const checkPending = async () => {
    if (!pending) return;
    try {
      settle(await reconcile(pending.reference).unwrap());
    } catch {
      // Not confirmed yet or offline: the next check tries again.
    }
  };

  const choosePayment = (next: PayWith) => {
    setPicked(next);
    attemptKey.current = null;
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
        <p className="mt-4 text-mute">The kitchen has your order. We’ll show you every step and your handover PIN on the tracking page.</p>
        <div className="ticket mx-auto mt-8 max-w-sm p-5 text-left [--ticket-pad:20px]">
          <div className="flex justify-between">
            <span className="t-eyebrow">Order total</span>
            <span className="t-num font-semibold">{nairaExact(placed.totalAmount)}</span>
          </div>
          <div className="mt-2 flex justify-between">
            <span className="t-eyebrow">Cashback when delivered</span>
            <span className="t-num font-semibold text-leaf-bright">+{naira(placed.expectedCashback ?? 0)}</span>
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

  if (pending) {
    return (
      <div className="mx-auto max-w-md py-10 text-center">
        <h1 className="text-[40px] sm:text-[48px]">{pending.virtualAccount ? "Make your transfer" : "Finish paying"}</h1>
        <p className="mb-8 mt-3 text-mute">We send your order to the kitchen as soon as the payment lands.</p>
        <PendingPaymentPanel payment={pending} check={checkPending} onSwitch={() => setPending(null)} />
      </div>
    );
  }

  if (cartCount === 0) {
    return (
      <Empty
        icon="bag"
        title="Your bag is empty"
        body="Nothing in here yet. The good stuff is a search away."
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
            <h1 className="text-[44px] sm:text-[56px]">Your bag</h1>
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
            {coverage && <span className={cn("stamp stamp-dot", deliversHere ? "text-leaf-bright" : "text-pepper")}>{deliversHere ? "Covered" : needsPin ? "Needs a pin" : "Not covered"}</span>}
            <Icon name="chevronRight" size={18} className="text-mute" />
          </button>
        </section>

        <section className="mt-10">
          <h2 className="text-[24px]">Pay with</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {[
              { k: "card" as const, t: "Card", s: "Pay online now", icon: "lock" as const, ok: true },
              { k: "bank_transfer" as const, t: "Bank transfer", s: "To a one-time account", icon: "bank" as const, ok: true },
              {
                k: "wallet" as const,
                t: "Wallet",
                s: !isAuthenticated ? "Sign in to use it" : canWallet || total === null ? `Balance ${nairaExact(balance)}` : `Top up ${nairaExact(total - balance)} more`,
                icon: "wallet" as const,
                ok: canWallet,
              },
            ].map((p) => (
              <button
                key={p.k}
                disabled={!p.ok}
                onClick={() => choosePayment(p.k)}
                className={cn(
                  "relative flex items-center gap-3 rounded-[18px] border p-4 text-left transition-all",
                  payWith === p.k ? "border-ink bg-ink text-paper" : "hairline bg-chalk hover:border-ink",
                  !p.ok && "opacity-50",
                )}
              >
                <span className={cn("grid size-10 shrink-0 place-items-center rounded-full", payWith === p.k ? "bg-paper/10" : "bg-paper-2")}>
                  <Icon name={p.icon} size={18} />
                </span>
                <span>
                  <span className="block font-semibold">{p.t}</span>
                  <span className={cn("block text-[13px]", payWith === p.k ? "text-paper/60" : "text-mute")}>{p.s}</span>
                </span>
              </button>
            ))}
          </div>
          {canSplit && payWith !== "wallet" && (
            <label className="mt-3 flex cursor-pointer items-center gap-3 rounded-[14px] border hairline px-4 py-3 text-[14px]">
              <input
                type="checkbox"
                className="check"
                checked={useBalance}
                onChange={(e) => {
                  setUseBalance(e.target.checked);
                  attemptKey.current = null;
                }}
              />
              Use my {nairaExact(balance)} wallet balance first
            </label>
          )}
          {isAuthenticated && total !== null && !canWallet && (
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
          {isAuthenticated && (
            <form
              className="mb-4 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                setPromoCode(promoInput.trim() || null);
              }}
            >
              <input className="input !h-10 min-w-0 flex-1" aria-label="Promo code" placeholder="Promo code" maxLength={100} value={promoInput} onChange={(e) => setPromoInput(e.target.value)} />
              {promoCode ? (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setPromoCode(null); setPromoInput(""); }}>Remove</button>
              ) : (
                <button className="btn btn-ghost btn-sm" disabled={!promoInput.trim()}>Apply</button>
              )}
            </form>
          )}
          <div className="space-y-1.5 text-[14px] text-mute">
            <div className="flex justify-between"><span>Items</span><span className="t-num">{nairaExact(quote?.pricing.subtotal ?? cartTotal)}</span></div>
            {quote && (
              <>
                {quote.pricing.discountAmount > 0 && <div className="flex justify-between text-leaf"><span>{quote.promotionApplied?.name ?? "Discount"}</span><span className="t-num">−{nairaExact(quote.pricing.discountAmount)}</span></div>}
                <div className="flex justify-between"><span>Delivery{quote.distanceKm != null && ` (${quote.distanceKm} km)`}</span><span className="t-num">{quote.pricing.deliveryFee ? nairaExact(quote.pricing.deliveryFee) : "Free"}</span></div>
                <div className="flex justify-between"><span>Service fee</span><span className="t-num">{nairaExact(quote.pricing.serviceFee)}</span></div>
                {!!quote.pricing.vatAmount && <div className="flex justify-between"><span>VAT ({quote.pricing.vatRatePct}%)</span><span className="t-num">{nairaExact(quote.pricing.vatAmount)}</span></div>}
              </>
            )}
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="font-semibold">Total</span>
            <span className="t-num text-[30px] font-semibold tracking-tight">
              {total !== null ? nairaExact(total) : isAuthenticated && !current?.error ? <Spinner size={20} /> : "-"}
            </span>
          </div>
          {split && <p className="t-num mt-1 text-right text-[13px] text-mute">{nairaExact(balance)} wallet + {nairaExact(gatewayAmount)} {payWith === "card" ? "card" : "transfer"}</p>}
          {quote ? (
            <div className="mt-3 flex items-center justify-between rounded-[12px] bg-leaf-soft px-3 py-2 text-[13px] text-leaf">
              <span className="flex items-center gap-1.5"><Icon name="gift" size={15} /> Cashback when delivered</span>
              <span className="t-num font-semibold">+{naira(quote.pricing.expectedCashback)}</span>
            </div>
          ) : (
            !isAuthenticated && <p className="mt-2 text-[13px] text-mute">Delivery, service fee and VAT show once you sign in.</p>
          )}
          {current?.error && (
            <Notice tone="error" className="mt-4">
              {current.error}{" "}
              <button className="font-semibold underline" onClick={() => cartInput && void fetchQuote(cartInput, cartKey)}>Try again</button>
            </Notice>
          )}
          {quote?.promoError && <Notice tone="warn" className="mt-4">{quote.promoError}</Notice>}
          {problem && (
            <Notice tone="warn" className="mt-4">
              {problem}{" "}
              {quote?.deliveryProblem && <button className="font-semibold underline" onClick={() => setLocOpen(true)}>{quote.deliveryProblem.code === "LOCATION_REQUIRED" ? "Open the map" : "Change address"}</button>}
            </Notice>
          )}
          {error && <Notice tone="error" className="mt-4">{error}</Notice>}
          {coverageFailed && !coverage && !checking && addr.line1 && (
            <Notice tone="error" className="mt-4">
              We couldn’t check that we deliver to your address. <button className="font-semibold underline" onClick={runCoverage}>Try again</button>
            </Notice>
          )}
          {blocked && !quote?.deliveryProblem && <Notice tone="warn" className="mt-4">{coverage?.message}</Notice>}
          {isAuthenticated ? (
            <button onClick={placeOrder} disabled={placing || !quote || !!problem || !!quote.promoError || !covered || !addr.line1} className="btn btn-accent btn-lg btn-block mt-5">
              {placing ? <Spinner size={18} /> : (<>Place order {total !== null && <span className="t-num ml-1">{nairaExact(total)}</span>}</>)}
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
