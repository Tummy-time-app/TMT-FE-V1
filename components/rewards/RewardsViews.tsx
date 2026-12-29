"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, useRef, useState, type ReactNode } from "react";
import {
  useGetWalletDepositsQuery,
  useInitiateDepositMutation,
  useVerifyDepositMutation,
  useGetCashbackSummaryQuery,
  useGetFreeDeliveryProgressQuery,
  useGetLoyaltyBalanceQuery,
  useGetRedemptionOptionsQuery,
  useGetWalletQuery,
  useGetWalletTransactionsQuery,
  useRedeemPointsMutation,
} from "@/features/rewards/rewardsApi";
import {
  CASHBACK_RATE,
  computeLoyaltyPointsForDeposit,
  FREE_DELIVERY_MILESTONE,
  LOYALTY_DEPOSIT_THRESHOLD,
  LOYALTY_POINTS_PER_COMPLETED_ORDER,
  LOYALTY_REDEMPTION_RATE,
  WALLET_DEPOSIT_MAX,
  WALLET_DEPOSIT_MIN,
  WALLET_QUICK_AMOUNTS,
} from "@/features/rewards/constants";
import type { LoyaltyReason, WalletDeposit, WalletTransactionType } from "@/features/rewards/types";
import type { User } from "@/features/auth/types";
import { dateShort, naira, nairaExact, num, relativeTime, shortId, timeOnly } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { cn } from "@/lib/utils/cn";
import { goToGateway, loadPendingPayment, paymentFailureMessage, savePendingPayment, type PendingPayment } from "@/lib/pendingPayment";
import { PendingPaymentPanel } from "@/components/payments/PendingPaymentPanel";
import { Icon, type IconName } from "@/components/ds/Icon";
import { Empty, ErrorState, Spinner } from "@/components/ds/Feedback";
import { Modal } from "@/components/ds/Modal";
import { Notice } from "@/components/ds/Form";
import { useToast } from "@/components/ds/Toast";
import { AuthGate } from "@/components/shell/AuthGate";

/* ------------------------------------------------------------------ chrome */

const TABS: { href: string; label: string; icon: IconName }[] = [
  { href: "/wallet", label: "Wallet", icon: "wallet" },
  { href: "/cashback", label: "Cashback", icon: "percent" },
  { href: "/loyalty-points", label: "Points", icon: "sparkle" },
  { href: "/free-deliveries", label: "Free deliveries", icon: "bike" },
];

function RewardsFrame({ title, kicker, children }: { title: ReactNode; kicker: string; children: (user: User) => ReactNode }) {
  const pathname = usePathname();
  return (
    <div>
      <h1 className="t-display text-[clamp(40px,6vw,76px)]">{title}</h1>
      <p className="mt-2 max-w-lg text-[15.5px] text-mute">{kicker}</p>
      <nav className="scroll-x mt-8 flex gap-2 border-b hairline pb-4">
        {TABS.map((t) => (
          <Link key={t.href} href={t.href} className="chip" data-active={pathname === t.href || undefined}>
            <Icon name={t.icon} size={14} /> {t.label}
          </Link>
        ))}
      </nav>
      <div className="mt-8">
        <AuthGate>{children}</AuthGate>
      </div>
    </div>
  );
}

function Ledger<T extends { id: string; createdAt: string }>({
  rows,
  render,
  emptyTitle,
  emptyBody,
  emptyIcon,
}: {
  rows: T[];
  render: (r: T) => { icon: IconName; title: string; sub?: string; amount: string; positive: boolean };
  emptyTitle: string;
  emptyBody: string;
  emptyIcon: IconName;
}) {
  if (!rows.length) return <Empty compact icon={emptyIcon} title={emptyTitle} body={emptyBody} />;
  return (
    <ul className="divide-y divide-[var(--hair)]">
      {rows.map((r) => {
        const v = render(r);
        return (
          <li key={r.id} className="flex items-center gap-4 py-3.5">
            <span className={cn("grid size-10 shrink-0 place-items-center rounded-full", v.positive ? "bg-leaf/10 text-leaf" : "bg-paper-2 text-ink")}>
              <Icon name={v.icon} size={17} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{v.title}</p>
              <p className="text-[12.5px] text-mute">
                {dateShort(r.createdAt)}
                {v.sub ? `, ${v.sub}` : ""}
              </p>
            </div>
            <span className={cn("t-num text-[15px] font-semibold", v.positive ? "text-leaf" : "text-ink")}>{v.amount}</span>
          </li>
        );
      })}
    </ul>
  );
}

/* ------------------------------------------------------------------ wallet */

const TX: Record<WalletTransactionType, { label: string; icon: IconName }> = {
  deposit: { label: "Top-up", icon: "plus" },
  order_payment: { label: "Order payment", icon: "bag" },
  cashback_credit: { label: "Cashback", icon: "percent" },
  refund: { label: "Refund", icon: "refresh" },
  loyalty_redemption: { label: "Points redeemed", icon: "sparkle" },
  reversal: { label: "Cashback taken back", icon: "refresh" },
  adjustment: { label: "Balance adjustment", icon: "wallet" },
};

function TopUpModal({
  userId,
  open,
  onClose,
  pending,
  setPending,
}: {
  userId: string;
  open: boolean;
  onClose: () => void;
  pending: PendingPayment | null;
  setPending: (p: PendingPayment | null) => void;
}) {
  const [preset, setPreset] = useState<number>(WALLET_QUICK_AMOUNTS[1]);
  const [custom, setCustom] = useState("");
  const [method, setMethod] = useState<"card" | "bank_transfer">("card");
  const [error, setError] = useState<string | null>(null);
  const [initiate, { isLoading }] = useInitiateDepositMutation();
  const [verify] = useVerifyDepositMutation();
  const attemptKey = useRef<string | null>(null);
  const toast = useToast();
  const amount = custom ? Number(custom) : preset;
  const pts = computeLoyaltyPointsForDeposit(amount);
  const outOfRange = amount < WALLET_DEPOSIT_MIN || amount > WALLET_DEPOSIT_MAX;

  /** Returns true once the top-up has succeeded or failed for good. */
  const settle = (deposit: WalletDeposit): boolean => {
    if (deposit.status === "pending") return false;
    setPending(null);
    if (deposit.status === "successful") {
      toast.success(`${naira(deposit.amount)} added to your wallet`);
      setCustom("");
      onClose();
    } else {
      setError(paymentFailureMessage(deposit.failureReason));
    }
    return true;
  };

  const submit = async () => {
    setError(null);
    // The same key is reused after a lost connection, so a retry can't charge twice.
    attemptKey.current ??= crypto.randomUUID();
    try {
      const r = await initiate({ userId, amount, method, idempotencyKey: attemptKey.current }).unwrap();
      attemptKey.current = null;
      if (settle(r.deposit)) return;
      setPending({ userId, reference: r.deposit.reference, amount: Number(r.deposit.amount), virtualAccount: r.virtualAccount, authorizationUrl: r.authorizationUrl });
      if (r.authorizationUrl) goToGateway(r.authorizationUrl);
    } catch (e) {
      const err = normalizeApiError(e as never);
      if (typeof err.status === "number") attemptKey.current = null;
      setError(err.message);
    }
  };

  const check = async () => {
    if (!pending) return;
    try {
      settle((await verify(pending.reference).unwrap()).deposit);
    } catch {
      // Not confirmed yet or offline: the next check tries again.
    }
  };

  if (pending) {
    return (
      <Modal open={open} onClose={onClose} eyebrow="Wallet" title="Finish your top-up">
        <PendingPaymentPanel payment={pending} check={check} onSwitch={() => setPending(null)} />
      </Modal>
    );
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Wallet"
      title="Add money"
      footer={
        <button className="btn btn-primary btn-block btn-lg" disabled={isLoading || outOfRange} onClick={submit}>
          {isLoading ? <Spinner size={16} /> : <>Add {naira(amount || 0)}</>}
        </button>
      }
    >
      <div className="grid grid-cols-3 gap-2">
        {WALLET_QUICK_AMOUNTS.map((a) => (
          <button
            key={a}
            onClick={() => {
              setPreset(a);
              setCustom("");
              attemptKey.current = null;
            }}
            className={cn(
              "t-num rounded-[14px] border py-3.5 text-[15px] font-semibold transition-all",
              !custom && preset === a ? "border-ink bg-ink text-paper" : "hairline bg-chalk hover:border-ink",
            )}
          >
            {naira(a)}
          </button>
        ))}
      </div>
      <div className="input-group mt-3">
        <span className="input-adorn t-num">₦</span>
        <input
          className="input t-num"
          inputMode="numeric"
          placeholder="Other amount"
          value={custom}
          onChange={(e) => {
            setCustom(e.target.value.replace(/\D/g, ""));
            attemptKey.current = null;
          }}
        />
      </div>
      {outOfRange && <p className="field-error mt-2">Enter between {naira(WALLET_DEPOSIT_MIN)} and {naira(WALLET_DEPOSIT_MAX)}.</p>}
      <div className="mt-4 grid grid-cols-2 gap-2">
        {([["card", "Card"], ["bank_transfer", "Bank transfer"]] as const).map(([k, label]) => (
          <button
            key={k}
            onClick={() => {
              setMethod(k);
              attemptKey.current = null;
            }}
            className={cn("rounded-[14px] border py-3 text-[14px] font-semibold", method === k ? "border-ink bg-ink text-paper" : "hairline bg-chalk hover:border-ink")}
          >
            {label}
          </button>
        ))}
      </div>
      <div className={cn("mt-4 rounded-[14px] p-4 text-[14px]", pts ? "bg-palm/15" : "bg-paper-2")}>
        {pts ? (
          <p>
            <Icon name="sparkle" size={14} className="mr-1 inline text-palm" /> This top-up earns <b>{num(pts)} loyalty points</b>.
          </p>
        ) : (
          <p className="text-mute">Top up {naira(LOYALTY_DEPOSIT_THRESHOLD)} or more to earn loyalty points (1 point per ₦100).</p>
        )}
      </div>
      {error && <Notice tone="error" className="mt-3">{error}</Notice>}
    </Modal>
  );
}

const TOP_UPS_SHOWN = 5;

const TOP_UP_STATUS = {
  pending: { label: "Pending", tone: "text-mute", icon: "clock" },
  successful: { label: "Added", tone: "text-leaf", icon: "check" },
  failed: { label: "Failed", tone: "text-pepper", icon: "close" },
} as const;

function topUpNote(d: WalletDeposit): string | null {
  if (d.status === "pending") return "Waiting for your payment to be confirmed.";
  if (d.status === "successful") return null;
  return d.failureReason?.startsWith("Underpayment")
    ? "We received less than this amount. Contact support to sort it out."
    : "This payment didn’t go through.";
}

/** Every top-up attempt, including the ones Activity leaves out because no money reached the wallet. */
function TopUps({ userId, onSettled }: { userId: string; onSettled: (reference: string) => void }) {
  const { data: deposits = [], refetch } = useGetWalletDepositsQuery(userId);
  const [verify] = useVerifyDepositMutation();
  const [checking, setChecking] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const toast = useToast();

  if (!deposits.length) return null;

  const check = async (reference: string) => {
    setChecking(reference);
    try {
      const { deposit } = await verify(reference).unwrap();
      if (deposit.status === "pending") {
        toast.show("Not confirmed yet", { body: "We’ll add the money as soon as it arrives." });
      } else {
        onSettled(reference);
        if (deposit.status === "successful") toast.success(`${nairaExact(deposit.amount)} added to your wallet`);
        else toast.error("That top-up didn’t go through");
      }
    } catch (e) {
      toast.error("Couldn’t check that top-up", normalizeApiError(e as never).message);
      void refetch();
    } finally {
      setChecking(null);
    }
  };

  return (
    <div className="panel p-6">
      <h2 className="mb-2 text-[22px]">Top-ups</h2>
      <ul className="divide-y divide-[var(--hair)]">
        {(showAll ? deposits : deposits.slice(0, TOP_UPS_SHOWN)).map((d) => {
          const s = TOP_UP_STATUS[d.status];
          const note = topUpNote(d);
          return (
            <li key={d.id} className="flex items-center gap-4 py-3.5">
              <span className={cn("grid size-10 shrink-0 place-items-center rounded-full bg-paper-2", s.tone)}>
                <Icon name={s.icon} size={17} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="t-num font-semibold">{nairaExact(d.amount)}</p>
                <p className="text-[12.5px] text-mute">{dateShort(d.createdAt)}, {timeOnly(d.createdAt)}</p>
                {note && <p className="text-[12.5px] text-mute">{note}</p>}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-2">
                <span className={cn("stamp stamp-dot", s.tone)}>{s.label}</span>
                {d.status === "pending" && (
                  <button className="btn btn-ghost btn-sm" disabled={checking !== null} onClick={() => check(d.reference)}>
                    {checking === d.reference ? <Spinner size={14} /> : "Check now"}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {deposits.length > TOP_UPS_SHOWN && (
        <button className="btn btn-ghost btn-sm mt-3" onClick={() => setShowAll((v) => !v)}>
          {showAll ? "Show fewer" : `Show all ${deposits.length}`}
        </button>
      )}
    </div>
  );
}

function WalletBody({ user }: { user: User }) {
  const [pending, setPendingState] = useState(() => loadPendingPayment("deposit", user.id));
  const [topUp, setTopUp] = useState(!!pending);
  const setPending = (p: PendingPayment | null) => {
    savePendingPayment("deposit", p);
    setPendingState(p);
  };
  const wallet = useGetWalletQuery(user.id);
  const tx = useGetWalletTransactionsQuery(user.id);
  const cash = useGetCashbackSummaryQuery(user.id);
  const pts = useGetLoyaltyBalanceQuery(user.id);
  const fd = useGetFreeDeliveryProgressQuery(user.id);
  const [filter, setFilter] = useState<"all" | "in" | "out">("all");

  const rows = useMemo(
    () => (tx.data ?? []).filter((t) => filter === "all" || (filter === "in") === (Number(t.amount) > 0)),
    [tx.data, filter],
  );

  if (wallet.isError) return <ErrorState message={normalizeApiError(wallet.error as never).message} onRetry={wallet.refetch} />;
  const balance = Number(wallet.data?.balance ?? 0);

  return (
    <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr]">
      <div className="space-y-6">
        <div className="grain relative overflow-hidden rounded-[28px] bg-ink p-7 text-paper sm:p-9">
          <div className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-pepper/30 blur-3xl" />
          <div className="relative">
            <div className="flex items-center justify-between">
              <span className="t-eyebrow !text-paper/50">Available balance</span>
              <span className="t-num text-[12px] text-paper/40">{shortId(wallet.data?.id ?? user.id)}</span>
            </div>
            {wallet.isLoading ? (
              <div className="skel mt-4 h-16 w-60 !bg-paper/10" />
            ) : (
              <p className="t-num mt-3 text-[clamp(48px,7vw,84px)] font-semibold leading-none tracking-tight">{naira(balance)}</p>
            )}
            <p className="mt-3 text-[14px] text-paper/60">Pay for orders instantly. Refunds and cashback land here.</p>
            <div className="mt-7 flex flex-wrap gap-2">
              <button className="btn btn-accent btn-lg" onClick={() => setTopUp(true)}>
                <Icon name="plus" size={18} /> Add money
              </button>
              <Link href="/loyalty-points" className="btn btn-lg !bg-paper/10 !text-paper hover:!bg-paper/20">
                Redeem points
              </Link>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {[
            { href: "/cashback", label: "Cashback", v: cash.data ? naira(cash.data.totalEarned) : "-", icon: "percent" as const },
            { href: "/loyalty-points", label: "Points", v: pts.data ? num(pts.data.balance) : "-", icon: "sparkle" as const },
            { href: "/free-deliveries", label: "Free rides", v: fd.data ? String(fd.data.progress.creditsAvailable) : "-", icon: "bike" as const },
          ].map((s) => (
            <Link key={s.href} href={s.href} className="panel lift p-4">
              <Icon name={s.icon} size={16} className="text-pepper" />
              <p className="t-num mt-3 text-[22px] font-semibold">{s.v}</p>
              <p className="text-[12.5px] text-mute">{s.label}</p>
            </Link>
          ))}
        </div>
        <TopUps userId={user.id} onSettled={(reference) => pending?.reference === reference && setPending(null)} />
      </div>

      <div className="panel p-6">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-[22px]">Activity</h2>
          <div className="segmented">
            {(["all", "in", "out"] as const).map((f) => (
              <button key={f} data-active={filter === f || undefined} onClick={() => setFilter(f)}>
                {f === "all" ? "All" : f === "in" ? "In" : "Out"}
              </button>
            ))}
          </div>
        </div>
        {tx.isLoading ? (
          <div className="space-y-3 pt-3">{[0, 1, 2, 3].map((i) => <div key={i} className="skel h-12" />)}</div>
        ) : (
          <Ledger
            rows={rows}
            emptyIcon="wallet"
            emptyTitle="Nothing here yet"
            emptyBody="Top-ups, payments and refunds will be listed here."
            render={(t) => {
              const m = TX[t.type] ?? { label: "Wallet activity", icon: "wallet" };
              const positive = Number(t.amount) > 0;
              const a = Math.abs(Number(t.amount));
              return {
                icon: m.icon,
                title: m.label,
                sub: t.orderId ? `Order ${shortId(t.orderId)}` : undefined,
                amount: `${positive ? "+" : "−"}${naira(a)}`,
                positive,
              };
            }}
          />
        )}
      </div>
      <TopUpModal userId={user.id} open={topUp} onClose={() => setTopUp(false)} pending={pending} setPending={setPending} />
    </div>
  );
}

export function WalletView() {
  return (
    <RewardsFrame title={<>Your wallet<span className="text-pepper">.</span></>} kicker="One balance for paying, refunds and everything you earn back.">
      {(u) => <WalletBody user={u} />}
    </RewardsFrame>
  );
}

/* ---------------------------------------------------------------- cashback */

function CashbackBody({ user }: { user: User }) {
  const { data, isLoading, isError, error, refetch } = useGetCashbackSummaryQuery(user.id);
  if (isError) return <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />;
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr]">
      <div className="space-y-5">
        <div className="grain relative overflow-hidden rounded-[28px] bg-leaf p-8 text-paper">
          <p className="t-eyebrow !text-paper/60">Total cashback earned</p>
          {isLoading ? <div className="skel mt-4 h-16 w-48 !bg-paper/10" /> : <p className="t-num mt-3 text-[72px] font-semibold leading-none">{naira(data?.totalEarned ?? 0)}</p>}
          <p className="mt-3 text-paper/70">Paid straight into your wallet after each delivered order.</p>
        </div>
        <div className="ticket p-6">
          <p className="t-eyebrow">How it works</p>
          <p className="mt-2 font-display text-[26px] font-bold leading-tight">
            Every ₦500 of items earns ₦{Math.round(500 * CASHBACK_RATE)} back.
          </p>
          <div className="ticket-tear" />
          <ul className="space-y-2 text-[14px] text-mute">
            <li className="flex gap-2"><Icon name="check" size={16} className="mt-0.5 text-leaf" /> Credited when the order is marked delivered</li>
            <li className="flex gap-2"><Icon name="check" size={16} className="mt-0.5 text-leaf" /> Counted on your items, not delivery or service fees</li>
            <li className="flex gap-2"><Icon name="check" size={16} className="mt-0.5 text-leaf" /> Spend it on any order</li>
          </ul>
        </div>
      </div>
      <div className="panel p-6">
        <h2 className="mb-2 text-[22px]">Earned from</h2>
        {isLoading ? (
          <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="skel h-12" />)}</div>
        ) : (
          <Ledger
            rows={data?.history ?? []}
            emptyIcon="percent"
            emptyTitle="No cashback yet"
            emptyBody="Your first delivered order starts the count."
            render={(c) => {
              const net = Math.max(0, Number(c.amount) - Number(c.reversedAmount ?? 0));
              return {
                icon: "receipt",
                title: `Order ${shortId(c.orderId)}`,
                sub: Number(c.reversedAmount) > 0 ? "refunded order" : undefined,
                amount: `+${naira(net)}`,
                positive: net > 0,
              };
            }}
          />
        )}
      </div>
    </div>
  );
}

export function CashbackView() {
  return (
    <RewardsFrame title={<>Cashback<span className="text-pepper">.</span></>} kicker="A little back on every order, automatically.">
      {(u) => <CashbackBody user={u} />}
    </RewardsFrame>
  );
}

/* ----------------------------------------------------------------- loyalty */

const REASON: Record<LoyaltyReason, { label: string; icon: IconName }> = {
  wallet_deposit: { label: "Wallet top-up", icon: "wallet" },
  order_completed: { label: "Order delivered", icon: "bag" },
  redemption: { label: "Redeemed for cash", icon: "refresh" },
  promotion: { label: "Promotion", icon: "gift" },
  referral: { label: "Referral", icon: "users" },
};

function LoyaltyBody({ user }: { user: User }) {
  const { data, isLoading, isError, error, refetch } = useGetLoyaltyBalanceQuery(user.id);
  const opts = useGetRedemptionOptionsQuery();
  const [redeem, { isLoading: busy }] = useRedeemPointsMutation();
  const [pick, setPick] = useState<number | null>(null);
  const toast = useToast();
  if (isError) return <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />;
  const balance = data?.balance ?? 0;

  return (
    <div className="space-y-8">
      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <div className="grain relative overflow-hidden rounded-[28px] bg-palm p-8 text-ink">
          <p className="t-eyebrow !text-ink/60">Points balance</p>
          {isLoading ? <div className="skel mt-4 h-16 w-48" /> : <p className="t-num mt-3 text-[clamp(56px,8vw,96px)] font-semibold leading-none">{num(balance)}</p>}
          <p className="mt-3 text-ink/70">Worth {naira(Math.floor(balance * LOYALTY_REDEMPTION_RATE))} in wallet credit.</p>
        </div>
        <div className="panel p-6">
          <p className="t-eyebrow">Earn points</p>
          <ul className="mt-3 space-y-3 text-[14.5px]">
            <li className="flex items-start gap-3"><span className="grid size-8 place-items-center rounded-full bg-paper-2"><Icon name="bag" size={15} /></span> <span><b>{LOYALTY_POINTS_PER_COMPLETED_ORDER} points</b> for every delivered order</span></li>
            <li className="flex items-start gap-3"><span className="grid size-8 place-items-center rounded-full bg-paper-2"><Icon name="wallet" size={15} /></span> <span><b>1 point per ₦100</b> on wallet top-ups of {naira(data?.depositThreshold ?? LOYALTY_DEPOSIT_THRESHOLD)}+</span></li>
            <li className="flex items-start gap-3"><span className="grid size-8 place-items-center rounded-full bg-paper-2"><Icon name="refresh" size={15} /></span> <span>Redeem <b>100 points for ₦10</b>, straight to your wallet</span></li>
          </ul>
        </div>
      </div>

      <div>
        <h2 className="text-[26px]">Redeem</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {(opts.data ?? []).map((o) => {
            const can = balance >= o.points;
            return (
              <button
                key={o.points}
                disabled={!can || busy}
                onClick={() => setPick(o.points)}
                className={cn("ticket lift p-5 text-left disabled:cursor-not-allowed disabled:opacity-50", pick === o.points && "ring-2 ring-ink")}
              >
                <p className="t-num text-[13px] text-mute">{num(o.points)} pts</p>
                <p className="t-num mt-1 text-[34px] font-semibold">{naira(o.nairaValue)}</p>
                <p className="mt-2 text-[12.5px] text-mute">{can ? "Tap to redeem" : `${num(o.points - balance)} more to go`}</p>
              </button>
            );
          })}
          {opts.isLoading && [0, 1, 2].map((i) => <div key={i} className="skel h-32 rounded-[20px]" />)}
        </div>
        {pick && (
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-[18px] bg-ink p-4 text-paper">
            <p className="flex-1">Swap <b className="t-num">{num(pick)}</b> points for wallet credit?</p>
            <button className="btn btn-ghost !border-paper/20 !text-paper" onClick={() => setPick(null)}>Not now</button>
            <button
              className="btn btn-accent"
              disabled={busy}
              onClick={async () => {
                try {
                  const r = await redeem({ userId: user.id, points: pick }).unwrap();
                  toast.success(`${naira(r.nairaCredited)} added to your wallet`);
                  setPick(null);
                } catch (e) {
                  toast.error("Couldn’t redeem", normalizeApiError(e as never).message);
                }
              }}
            >
              {busy ? <Spinner size={16} /> : "Redeem"}
            </button>
          </div>
        )}
      </div>

      <div className="panel p-6">
        <h2 className="mb-2 text-[22px]">Points history</h2>
        <Ledger
          rows={data?.history ?? []}
          emptyIcon="sparkle"
          emptyTitle="No points yet"
          emptyBody="Order something or top up your wallet to start earning."
          render={(h) => ({
            icon: REASON[h.reason]?.icon ?? "sparkle",
            title: REASON[h.reason]?.label ?? h.reason,
            sub: h.orderId ? `Order ${shortId(h.orderId)}` : undefined,
            amount: `${h.delta > 0 ? "+" : "−"}${num(Math.abs(h.delta))} pts`,
            positive: h.delta > 0,
          })}
        />
      </div>
    </div>
  );
}

export function LoyaltyView() {
  return (
    <RewardsFrame title={<>Loyalty points<span className="text-pepper">.</span></>} kicker="Points for ordering and topping up. Swap them for wallet cash whenever you like.">
      {(u) => <LoyaltyBody user={u} />}
    </RewardsFrame>
  );
}

/* ----------------------------------------------------------- free delivery */

function FreeDeliveryBody({ user }: { user: User }) {
  const { data, isLoading, isError, error, refetch } = useGetFreeDeliveryProgressQuery(user.id);
  if (isError) return <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />;
  if (isLoading || !data) return <div className="skel h-72 rounded-[28px]" />;
  const done = data.progress.ordersTowardReward % FREE_DELIVERY_MILESTONE;
  const credits = data.progress.creditsAvailable;
  const EV = { earned: { t: "Free delivery earned", i: "gift" as const, p: true }, used: { t: "Free delivery used", i: "bike" as const, p: false }, expired: { t: "Credit expired", i: "clock" as const, p: false } };

  return (
    <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr]">
      <div className="grain relative overflow-hidden rounded-[28px] bg-ink p-8 text-paper sm:p-10">
        <p className="t-eyebrow !text-paper/50">Punch card</p>
        <h2 className="t-display mt-3 text-[clamp(32px,4vw,52px)]">
          {FREE_DELIVERY_MILESTONE - done} more order{FREE_DELIVERY_MILESTONE - done === 1 ? "" : "s"} to a free delivery.
        </h2>
        <div className="mt-8 flex gap-3">
          {Array.from({ length: FREE_DELIVERY_MILESTONE }).map((_, i) => (
            <div
              key={i}
              className={cn(
                "grid aspect-square flex-1 place-items-center rounded-full border-2 border-dashed transition-all",
                i < done ? "rotate-[-8deg] border-pepper bg-pepper text-paper" : "border-paper/25 text-paper/25",
              )}
            >
              <Icon name={i < done ? "check" : "bike"} size={28} strokeWidth={i < done ? 2.6 : 1.6} />
            </div>
          ))}
        </div>
        <div className="mt-8 flex items-center justify-between rounded-[18px] bg-paper/10 px-5 py-4">
          <span className="text-paper/70">Credits ready to use</span>
          <span className="t-num text-[32px] font-semibold text-palm">{credits}</span>
        </div>
      </div>
      <div className="panel p-6">
        <h2 className="mb-2 text-[22px]">History</h2>
        <Ledger
          rows={data.history}
          emptyIcon="bike"
          emptyTitle="Nothing yet"
          emptyBody={`Every ${FREE_DELIVERY_MILESTONE} delivered orders earns you one free delivery.`}
          render={(h) => ({ icon: EV[h.event].i, title: EV[h.event].t, sub: h.orderId ? `Order ${shortId(h.orderId)}` : relativeTime(h.createdAt), amount: h.event === "earned" ? "+1" : "−1", positive: EV[h.event].p })}
        />
      </div>
    </div>
  );
}

export function FreeDeliveryView() {
  return (
    <RewardsFrame title={<>Free deliveries<span className="text-pepper">.</span></>} kicker={`Every ${FREE_DELIVERY_MILESTONE} delivered orders, the next ride is on us.`}>
      {(u) => <FreeDeliveryBody user={u} />}
    </RewardsFrame>
  );
}
