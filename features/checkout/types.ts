import type { Order } from "@/features/orders/types";

/** Mirrors order-service's cartService.ts / paymentService.ts (Sprint 3). */
export type CheckoutMethod = "card" | "bank_transfer" | "wallet" | "wallet_plus_card" | "wallet_plus_transfer";

export type PaymentState = "processing" | "successful" | "failed" | "pending" | "timed_out" | "cancelled";

export interface CartLine {
  menuItemId: string;
  quantity: number;
  variantIds?: string[];
  extraIds?: string[];
  specialInstructions?: string;
}

export interface CartInput {
  restaurantId: string;
  items: CartLine[];
  promoCode?: string | null;
  zoneId?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  deliveryAddress?: string | null;
  replaceCart?: boolean;
}

export interface Quote {
  restaurant: { id: string; name: string; isOpen: boolean; storeStatus: string };
  zoneStatus: string;
  /** Why this can’t be delivered to the chosen spot, if it can’t. */
  deliveryProblem?: { code: "LOCATION_REQUIRED" | "OUTSIDE_DELIVERY_AREA" | "TOO_FAR"; message: string } | null;
  distanceKm?: number | null;
  unavailableItems: string[];
  pricing: {
    subtotal: number;
    discountAmount: number;
    deliveryFee: number;
    serviceFee: number;
    vatRatePct?: number;
    vatAmount?: number;
    totalAmount: number;
    expectedCashback: number;
    minimumOrder: number;
    minimumOrderShortfall: number;
  };
  eta: { totalMinutes: number };
  promotionApplied: { id: string; name: string; discountAmount: number } | null;
  promoError: string | null;
}

export interface Payment {
  id: string;
  reference: string;
  provider: string;
  status: PaymentState;
  amountTotal: string | number;
  walletPortion: string | number;
  gatewayPortion: string | number;
  failureReason?: string | null;
}

export interface VirtualAccount {
  accountNumber: string;
  bankName: string;
  accountName: string;
  expiresAt: string;
}

export interface SavedCart {
  restaurantId: string;
  restaurantName: string;
  items: CartLine[];
}

export interface Receipt {
  orderId: string | null;
  paymentReference: string;
  amountTotal: number;
  walletPortion: number;
  gatewayPortion: number;
  method: CheckoutMethod;
  status: PaymentState;
  paidAt: string | null;
  refundedAt?: string | null;
  createdAt: string;
}

export interface CheckoutInput {
  paymentMethod: CheckoutMethod;
  expectedTotal: number;
  deliveryAddress: string;
  walletAmount?: number;
  idempotencyKey: string;
}

export interface CheckoutResult {
  payment: Payment;
  order: Order | null;
  virtualAccount?: VirtualAccount;
  authorizationUrl?: string;
  idempotentReplay?: boolean;
}
