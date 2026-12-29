"use client";

import { useState } from "react";
import {
  useCancelPayoutMutation,
  useGetPayoutQuery,
  useListPayoutHistoryQuery,
  useListStoresOwedQuery,
  useMarkPayoutPaidMutation,
  usePreparePayoutMutation,
  type StoreOwed,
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

/** Shows where to send the money, then records that it was sent. */
function SendDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { data: p, isError, error, refetch } = useGetPayoutQuery(id, { refetchOnMountOrArgChange: true });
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
        body="Only cancel if you haven’t sent the money. The store’s orders go back to being owed."
        confirmLabel="Cancel payout"
        danger
        onConfirm={async (reason) => {
          try {
            await cancel({ id, reason }).unwrap();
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
                await markPaid({ id, transferReference: reference.trim() }).unwrap();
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
            <KV k="Store" v={p.storeName} />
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
            <KV k={`Food sales, ${p.orderCount} ${p.orderCount === 1 ? "order" : "orders"}`} v={nairaExact(p.foodSales)} mono />
            <KV k="Our commission" v={`−${nairaExact(p.commission)}`} mono />
            <KV k="To send" v={nairaExact(p.netAmount)} mono strong />
          </div>
          <TextInput
            label="Transfer reference"
            value={reference}
            maxLength={100}
            onChange={(e) => setReference(e.target.value)}
            hint="Send the money from your bank first, then enter its reference. The store will see it."
          />
          {failed && <Notice tone="error">{failed}</Notice>}
        </div>
      )}
    </Modal>
  );
}

function OwedRow({ s, canPay, hasPending, onPrepared }: { s: StoreOwed; canPay: boolean; hasPending: boolean; onPrepared: (id: string) => void }) {
  const [prepare, { isLoading }] = usePreparePayoutMutation();
  const toast = useToast();
  const verified = !!s.bank?.verified;
  return (
    <tr>
      <td className="font-semibold">{s.name}</td>
      <td className="text-mute">{s.bank ? `${bankName(s.bank.bankCode)} •••• ${s.bank.accountEnding}` : "No bank account"}{s.bank && !verified && <span className="block text-[12px] text-pepper">Not verified</span>}</td>
      <td className="t-num text-right">{nairaExact(s.ready.foodSales)}</td>
      <td className="t-num text-right text-mute">−{nairaExact(s.ready.commission)}</td>
      <td className="t-num text-right font-semibold">{nairaExact(s.ready.net)}</td>
      <td className="t-num text-right text-mute">{nairaExact(s.waiting.net)}</td>
      {canPay && (
        <td className="text-right">
          {s.ready.net > 0 && (
            <button
              className="btn btn-primary btn-sm"
              disabled={isLoading || !verified || hasPending}
              title={!verified ? "This store needs a verified bank account first" : hasPending ? "Finish this store’s waiting payout first" : undefined}
              onClick={async () => {
                try {
                  onPrepared((await prepare(s.restaurantId).unwrap()).id);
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

function History() {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, error, refetch } = useListPayoutHistoryQuery({ page, limit: LIMIT });
  if (isError) return <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />;
  return (
    <TablePanel loading={isLoading} footer={data && <Pager page={page} totalPages={data.pagination.totalPages} total={data.pagination.total} onChange={setPage} />}>
      {data?.data.length === 0 ? (
        <Empty compact icon="bank" title="No past payouts" body="Payouts you finish or cancel are listed here." />
      ) : (
        <table className="dtable">
          <thead><tr><th>Payout</th><th>Store</th><th>Closed</th><th>Transfer reference</th><th>Status</th><th className="text-right">Amount</th></tr></thead>
          <tbody>
            {data?.data.map((p) => (
              <tr key={p.id}>
                <td className="t-num font-semibold">{p.reference}</td>
                <td>{p.storeName}</td>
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

export function AdminPayoutsView() {
  const { user } = useAuth();
  const { data, isLoading, isError, error, refetch } = useListStoresOwedQuery(undefined, { refetchOnMountOrArgChange: true });
  const [sending, setSending] = useState<string | null>(null);
  const canPay = !!user && PAYERS.includes(user.role);
  if (isError) return <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />;

  const pending = data?.pending ?? [];
  return (
    <div className="space-y-10">
      <div>
        <AdminHeader title="Store payouts" sub={`What each store is owed for its food, after our commission. Orders can be paid ${data?.delayHours ?? 24} hours after delivery.`} />
        {pending.length > 0 && (
          <section className="mb-8">
            <h2 className="mb-3 text-[22px]">Waiting to be sent</h2>
            <div className="space-y-2">
              {pending.map((p) => (
                <div key={p.id} className="panel flex flex-wrap items-center gap-4 p-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{p.storeName}</p>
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
          {data?.stores.length === 0 ? (
            <Empty compact icon="bank" title="Nothing owed" body="Stores appear here once their orders are delivered." />
          ) : (
            <table className="dtable">
              <thead><tr><th>Store</th><th>Bank account</th><th className="text-right">Food sales</th><th className="text-right">Commission</th><th className="text-right">Ready to pay</th><th className="text-right">Not ready yet</th>{canPay && <th />}</tr></thead>
              <tbody>
                {data?.stores.map((s) => (
                  <OwedRow key={s.restaurantId} s={s} canPay={canPay} hasPending={pending.some((p) => p.restaurantId === s.restaurantId)} onPrepared={setSending} />
                ))}
              </tbody>
            </table>
          )}
        </TablePanel>
      </div>
      <section>
        <h2 className="mb-3 text-[22px]">Past payouts</h2>
        <History />
      </section>
      {sending && <SendDialog key={sending} id={sending} onClose={() => setSending(null)} />}
    </div>
  );
}
