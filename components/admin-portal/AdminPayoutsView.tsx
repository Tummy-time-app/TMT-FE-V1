"use client";

import { useState } from "react";
import {
  useCancelPayoutMutation,
  useGetPayoutQuery,
  useListPayoutHistoryQuery,
  useListOwedQuery,
  useMarkPayoutPaidMutation,
  usePreparePayoutMutation,
  type PayoutKind,
  type PersonOwed,
} from "@/features/admin/payoutsApi";
import { useAuth } from "@/features/auth/hooks";
import { bankName } from "@/features/rider/riderOnboardingApi";
import { dateShort, dateTime, nairaExact } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { Icon } from "@/components/ds/Icon";
import { Empty, ErrorState, Spinner, Stamp } from "@/components/ds/Feedback";
import { Notice, TextInput } from "@/components/ds/Form";
import { KV } from "@/components/ds/Layout";
import { Modal } from "@/components/ds/Modal";
import { useToast } from "@/components/ds/Toast";
import { AdminHeader, Pager, ReasonDialog, TablePanel } from "./AdminKit";

const LIMIT = 20;
const PAYERS = ["super_admin", "admin", "finance"];

const COPY = {
  store: {
    title: "Store payouts",
    sub: (hours: number) => `What each store is owed for its food, after our commission. Orders can be paid ${hours} hours after delivery.`,
    column: "Store",
    empty: "Stores appear here once their orders are delivered.",
  },
  rider: {
    title: "Rider payouts",
    sub: () => "Each rider’s share of the delivery fee. A week runs Monday to Sunday and can be paid from the next Monday.",
    column: "Rider",
    empty: "Riders appear here once they deliver an order.",
  },
};

/** Shows where to send the money, then records that it was sent. */
function SendDialog({ kind, id, onClose }: { kind: PayoutKind; id: string; onClose: () => void }) {
  const { data: p, isError, error, refetch } = useGetPayoutQuery({ kind, id }, { refetchOnMountOrArgChange: true });
  const [markPaid, { isLoading }] = useMarkPayoutPaidMutation();
  const [cancel] = useCancelPayoutMutation();
  const [reference, setReference] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const toast = useToast();

  if (cancelling) {
    return (
      <ReasonDialog
        open
        onClose={() => setCancelling(false)}
        title="Cancel this payout?"
        body={`Only cancel if you haven’t sent the money. The ${kind}’s orders go back to being owed.`}
        confirmLabel="Cancel payout"
        danger
        onConfirm={async (reason) => {
          try {
            await cancel({ kind, id, reason }).unwrap();
          } catch (e) {
            throw new Error(normalizeApiError(e as never).message);
          }
          toast.success("Payout cancelled");
          onClose();
        }}
      />
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      eyebrow={p?.reference ?? "Payout"}
      title={p ? `Send ${nairaExact(p.netAmount)}` : "Payout"}
      footer={
        <div className="flex gap-2">
          <button className="btn btn-ghost" disabled={!p || isLoading} onClick={() => setCancelling(true)}>Not sent, cancel</button>
          <button
            className="btn btn-accent flex-1"
            disabled={!p || reference.trim().length < 3 || isLoading}
            onClick={async () => {
              setFailed(null);
              try {
                await markPaid({ kind, id, transferReference: reference.trim() }).unwrap();
                toast.success("Payout marked as paid");
                onClose();
              } catch (e) {
                setFailed(normalizeApiError(e as never).message);
              }
            }}
          >
            {isLoading ? <Spinner size={16} /> : "Mark as paid"}
          </button>
        </div>
      }
    >
      {isError ? (
        <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />
      ) : !p ? (
        <div className="skel h-56" />
      ) : (
        <div className="space-y-5">
          <div className="rounded-[16px] border hairline p-4">
            <KV k={COPY[kind].column} v={p.name} />
            <KV k="Bank" v={bankName(p.bankCode)} />
            <KV k="Account name" v={p.bankAccountName} />
            <div className="flex items-center justify-between gap-3 pt-1.5">
              <span className="t-num text-[22px] font-semibold tracking-wide">{p.bankAccountNumber}</span>
              <button
                className="btn btn-ghost btn-sm"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(p.bankAccountNumber);
                    toast.success("Account number copied");
                  } catch {
                    toast.error("Couldn’t copy the account number");
                  }
                }}
              >
                <Icon name="copy" size={14} /> Copy
              </button>
            </div>
          </div>
          <div>
            {p.foodSales != null && <KV k="Food sales" v={nairaExact(p.foodSales)} mono />}
            {p.commission != null && <KV k="Our commission" v={`−${nairaExact(p.commission)}`} mono />}
            <KV k={`To send for ${p.orderCount} ${p.orderCount === 1 ? "order" : "orders"}`} v={nairaExact(p.netAmount)} mono strong />
          </div>
          <TextInput
            label="Transfer reference"
            value={reference}
            maxLength={100}
            onChange={(e) => setReference(e.target.value)}
            hint={`Send the money from your bank first, then enter its reference. The ${kind} will see it.`}
          />
          {failed && <Notice tone="error">{failed}</Notice>}
        </div>
      )}
    </Modal>
  );
}

function OwedRow({ kind, s, canPay, hasPending, onPrepared }: { kind: PayoutKind; s: PersonOwed; canPay: boolean; hasPending: boolean; onPrepared: (id: string) => void }) {
  const [prepare, { isLoading }] = usePreparePayoutMutation();
  const toast = useToast();
  const verified = !!s.bank?.verified;
  return (
    <tr>
      <td className="font-semibold">{s.name}</td>
      <td className="text-mute">{s.bank ? `${bankName(s.bank.bankCode)} •••• ${s.bank.accountEnding}` : "No bank account"}{s.bank && !verified && <span className="block text-[12px] text-pepper">Not verified</span>}</td>
      {kind === "store" ? (
        <>
          <td className="t-num text-right">{nairaExact(s.ready.foodSales ?? 0)}</td>
          <td className="t-num text-right text-mute">−{nairaExact(s.ready.commission ?? 0)}</td>
        </>
      ) : (
        <td className="t-num text-right">{s.ready.orders}</td>
      )}
      <td className="t-num text-right font-semibold">{nairaExact(s.ready.net)}</td>
      <td className="t-num text-right text-mute">{nairaExact(s.waiting.net)}</td>
      {canPay && (
        <td className="text-right">
          {s.ready.net > 0 && (
            <button
              className="btn btn-primary btn-sm"
              disabled={isLoading || !verified || hasPending}
              title={!verified ? `This ${kind} needs a verified bank account first` : hasPending ? `Finish this ${kind}’s waiting payout first` : undefined}
              onClick={async () => {
                try {
                  onPrepared((await prepare({ kind, receiverId: s.id }).unwrap()).id);
                } catch (e) {
                  toast.error("Couldn’t prepare the payout", normalizeApiError(e as never).message);
                }
              }}
            >
              {isLoading ? <Spinner size={14} /> : "Prepare payout"}
            </button>
          )}
        </td>
      )}
    </tr>
  );
}

function History({ kind }: { kind: PayoutKind }) {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, error, refetch } = useListPayoutHistoryQuery({ kind, page, limit: LIMIT });
  if (isError) return <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />;
  return (
    <TablePanel loading={isLoading} footer={data && <Pager page={page} totalPages={data.pagination.totalPages} total={data.pagination.total} onChange={setPage} />}>
      {data?.data.length === 0 ? (
        <Empty compact icon="bank" title="No past payouts" body="Payouts you finish or cancel are listed here." />
      ) : (
        <table className="dtable">
          <thead><tr><th>Payout</th><th>{COPY[kind].column}</th><th>Closed</th><th>Transfer reference</th><th>Status</th><th className="text-right">Amount</th></tr></thead>
          <tbody>
            {data?.data.map((p) => (
              <tr key={p.id}>
                <td className="t-num font-semibold">{p.reference}</td>
                <td>{p.name}</td>
                <td className="text-mute">{dateShort(p.closedAt)}</td>
                <td className="text-mute">{p.transferReference ?? p.cancelReason ?? "-"}</td>
                <td><Stamp status={p.status} /></td>
                <td className="t-num text-right font-semibold">{nairaExact(p.netAmount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </TablePanel>
  );
}

export function AdminPayoutsView({ kind }: { kind: PayoutKind }) {
  const copy = COPY[kind];
  const { user } = useAuth();
  const { data, isLoading, isError, error, refetch } = useListOwedQuery(kind, { refetchOnMountOrArgChange: true });
  const [sending, setSending] = useState<string | null>(null);
  const canPay = !!user && PAYERS.includes(user.role);
  if (isError) return <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />;

  const pending = data?.pending ?? [];
  return (
    <div className="space-y-10">
      <div>
        <AdminHeader title={copy.title} sub={copy.sub(data?.delayHours ?? 24)} />
        {pending.length > 0 && (
          <section className="mb-8">
            <h2 className="mb-3 text-[22px]">Waiting to be sent</h2>
            <div className="space-y-2">
              {pending.map((p) => (
                <div key={p.id} className="panel flex flex-wrap items-center gap-4 p-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{p.name}</p>
                    <p className="text-[13px] text-mute">{bankName(p.bankCode)} •••• {p.accountEnding}, prepared {dateTime(p.createdAt)}</p>
                  </div>
                  <span className="t-num text-[18px] font-semibold">{nairaExact(p.netAmount)}</span>
                  {canPay && <button className="btn btn-accent btn-sm" onClick={() => setSending(p.id)}>Send or cancel</button>}
                </div>
              ))}
            </div>
          </section>
        )}
        <TablePanel loading={isLoading}>
          {data?.owed.length === 0 ? (
            <Empty compact icon="bank" title="Nothing owed" body={copy.empty} />
          ) : (
            <table className="dtable">
              <thead><tr><th>{copy.column}</th><th>Bank account</th>{kind === "store" ? <><th className="text-right">Food sales</th><th className="text-right">Commission</th></> : <th className="text-right">Deliveries</th>}<th className="text-right">Ready to pay</th><th className="text-right">Not ready yet</th>{canPay && <th />}</tr></thead>
              <tbody>
                {data?.owed.map((s) => (
                  <OwedRow key={s.id} kind={kind} s={s} canPay={canPay} hasPending={pending.some((p) => p.receiverId === s.id)} onPrepared={setSending} />
                ))}
              </tbody>
            </table>
          )}
        </TablePanel>
      </div>
      <section>
        <h2 className="mb-3 text-[22px]">Past payouts</h2>
        <History kind={kind} />
      </section>
      {sending && <SendDialog key={sending} kind={kind} id={sending} onClose={() => setSending(null)} />}
    </div>
  );
}
