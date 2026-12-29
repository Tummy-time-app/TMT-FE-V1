"use client";

import { useGetReceiptQuery } from "@/features/checkout/checkoutApi";
import type { CheckoutMethod, Receipt } from "@/features/checkout/types";
import { itemLabel } from "@/features/orders/display";
import type { Order } from "@/features/orders/types";
import { dateShort, nairaExact, shortId, timeOnly, titleCase } from "@/lib/format";
import { normalizeApiError } from "@/lib/utils/apiError";
import { ErrorState } from "@/components/ds/Feedback";
import { Icon } from "@/components/ds/Icon";
import { Modal } from "@/components/ds/Modal";
import { useToast } from "@/components/ds/Toast";

const METHOD: Record<CheckoutMethod, string> = {
  card: "Card",
  bank_transfer: "Bank transfer",
  wallet: "Wallet",
  wallet_plus_card: "Wallet and card",
  wallet_plus_transfer: "Wallet and bank transfer",
};

function receiptRows(receipt: Receipt, order: Order): [label: string, value: string][] {
  const at = receipt.paidAt ?? receipt.createdAt;
  const stopped = order.status === "cancelled" || order.status === "rejected";
  const paid = receipt.status === "successful";
  const refunded = order.paymentStatus === "refunded";
  const status = refunded ? "Refunded" : !paid ? titleCase(receipt.status) : stopped ? `Paid, order ${order.status === "cancelled" ? "cancelled" : "declined"}` : "Paid";
  const rows: [string, string][] = [
    ["Status", status],
    ["Paid with", METHOD[receipt.method] ?? titleCase(receipt.method)],
  ];
  if (Number(order.vatAmount) > 0) rows.push(["VAT included in total", nairaExact(order.vatAmount)]);
  if (receipt.walletPortion > 0 && receipt.gatewayPortion > 0) {
    rows.push(["From wallet", nairaExact(receipt.walletPortion)]);
    rows.push([receipt.method === "wallet_plus_transfer" ? "By transfer" : "By card", nairaExact(receipt.gatewayPortion)]);
  }
  if (refunded && receipt.refundedAt) rows.push(["Refunded on", dateShort(receipt.refundedAt)]);
  if (refunded && receipt.gatewayPortion > 0) rows.push(["Refund", "Your bank may take a few days to show it"]);
  if (paid && stopped && !refunded) rows.push(["Refund", "On its way to where you paid from"]);
  rows.push(["Date", `${dateShort(at)}, ${timeOnly(at)}`], ["Order", shortId(order.id)], ["Reference", receipt.paymentReference]);
  return rows;
}

export function PaymentReceipt({
  order,
  reference,
  restaurantName,
  open,
  onClose,
}: {
  order: Order;
  reference: string;
  restaurantName: string;
  open: boolean;
  onClose: () => void;
}) {
  const toast = useToast();
  const { data: receipt, isError, error, refetch } = useGetReceiptQuery(reference, { skip: !open });
  const rows = receipt ? receiptRows(receipt, order) : [];

  const share = async () => {
    if (!receipt) return;
    const text = [
      `TummyTime receipt: ${restaurantName}`,
      ...order.items.map((i) => `${i.quantity}× ${itemLabel(i)}`),
      `Total: ${nairaExact(receipt.amountTotal)}`,
      ...rows.map(([label, value]) => `${label}: ${value}`),
    ].join("\n");
    try {
      if (navigator.share) {
        await navigator.share({ title: "TummyTime receipt", text });
      } else {
        await navigator.clipboard.writeText(text);
        toast.success("Receipt copied");
      }
    } catch (e) {
      // Closing the share sheet also lands here.
      if ((e as Error).name !== "AbortError") toast.error("Couldn’t share the receipt");
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      eyebrow="Payment receipt"
      title={restaurantName}
      footer={
        <button className="btn btn-primary btn-block" disabled={!receipt} onClick={share}>
          <Icon name="copy" size={16} /> Share receipt
        </button>
      }
    >
      {isError ? (
        <ErrorState message={normalizeApiError(error as never).message} onRetry={refetch} />
      ) : !receipt ? (
        <div className="skel h-56" />
      ) : (
        <>
          <p className="t-num text-[40px] font-semibold tracking-tight">{nairaExact(receipt.amountTotal)}</p>
          <dl className="mt-4 divide-y divide-[var(--hair)] text-[14px]">
            {rows.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 py-2.5">
                <dt className="shrink-0 text-mute">{label}</dt>
                <dd className="min-w-0 text-right [overflow-wrap:anywhere] font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </Modal>
  );
}
