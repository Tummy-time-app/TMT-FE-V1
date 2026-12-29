import type { VirtualAccount } from "@/features/checkout/types";

/**
 * A payment the customer still has to finish (bank transfer, or a card page
 * on the gateway's site). Kept in localStorage so a reload or the redirect
 * back from the gateway can pick it up again.
 */
export interface PendingPayment {
  userId: string;
  reference: string;
  amount: number;
  virtualAccount?: VirtualAccount;
  /** The gateway's payment page, to go back to if they left without paying. */
  authorizationUrl?: string;
}

export type PendingKind = "order" | "deposit";

const key = (kind: PendingKind) => `tummytime_pending_${kind}`;

export function savePendingPayment(kind: PendingKind, payment: PendingPayment | null) {
  try {
    if (payment) window.localStorage.setItem(key(kind), JSON.stringify(payment));
    else window.localStorage.removeItem(key(kind));
  } catch {
    // storage unavailable: the payment still settles through the gateway webhook
  }
}

export function loadPendingPayment(kind: PendingKind, userId: string): PendingPayment | null {
  if (typeof window === "undefined") return null;
  try {
    const payment = JSON.parse(window.localStorage.getItem(key(kind)) ?? "null") as PendingPayment | null;
    return payment?.userId === userId ? payment : null;
  } catch {
    return null;
  }
}

/** Sends the customer to the gateway's page. Only ever follows https links. */
export function goToGateway(url: string): boolean {
  if (!url.startsWith("https://")) return false;
  window.location.assign(url);
  return true;
}

/** The backend fails closed with this text until a payment provider is chosen. */
export function paymentFailureMessage(reason?: string | null): string {
  if (reason?.includes("not configured")) {
    return "Card and bank transfer payments aren’t available yet. You can still pay from your wallet balance.";
  }
  return reason || "That payment didn’t go through. You haven’t been charged.";
}
