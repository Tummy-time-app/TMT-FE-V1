/**
 * Mirrors TMT-BE-V1's order-service — see shared/src/types.ts's OrderDTO
 * (the backend's own declared public contract) and
 * services/order-service/src/db/schema.ts. The DB row carries many more
 * vendor/rider-workflow columns (rejectionReason, riderInfo, prepStartedAt,
 * ...) that the actual API responses include too (Drizzle's `.returning()`
 * sends back the full row) — not modeled here since there's no vendor/rider
 * UI to use them yet; treat `Order` as the customer-relevant subset.
 */
export type OrderStatus =
  | "pending"
  | "confirmed"
  | "preparing"
  | "ready_for_pickup"
  | "rider_arrived"
  | "picked_up"
  | "out_for_delivery"
  | "delivered"
  | "rejected"
  | "cancelled";

export interface OrderItem {
  menuItemId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  variantName?: string;
  selectedExtras?: { name: string; price: number }[];
  specialInstructions?: string;
}

/**
 * "wallet" now means prepaid by any method (wallet, card or transfer); the
 * split lives on the payment. "pay_on_delivery" is no longer offered
 * and only exists on older orders, which must not be sent out.
 */
export type PaymentMethod = "wallet" | "pay_on_delivery";

/** Set once a rider accepts the delivery (order-service's riderOrders.ts PUT /:id/accept) — see features/rider/. */
export interface RiderInfo {
  riderId?: string;
  name?: string;
  phone?: string;
  vehicle?: string;
  plateNumber?: string;
  rating?: number;
  photoUrl?: string;
  etaMinutes?: number;
}

export interface Order {
  id: string;
  customerId: string;
  restaurantId: string;
  items: OrderItem[];
  status: OrderStatus;
  subtotalAmount?: string | number | null;
  discountAmount?: string | number | null;
  deliveryFee?: string | number | null;
  serviceFee?: string | number | null;
  vatAmount?: string | number | null;
  totalAmount: string | number;
  /** What the store's food sold for, without fees or VAT. Only on orders sent to stores. */
  foodSales?: number;
  expectedCashback?: string | number | null;
  /** Added alongside TMT-BE-V1's rewards-service integration — see features/rewards/. */
  paymentMethod?: PaymentMethod;
  paymentStatus?: "pending" | "paid" | "refunded";
  /** Identifies the payment's receipt. Missing on orders placed before online checkout. */
  paymentReference?: string | null;
  deliveryAddress?: string;
  /** The spot the customer paid for delivery to. Only sent to the rider who accepted the order, until it’s delivered. */
  deliveryLat?: number | null;
  deliveryLng?: number | null;
  /** Only sent to riders: how far the drop-off is from the store. */
  distanceKm?: number | null;
  /** Shown to the customer once out for delivery, given to the rider to confirm drop-off (features/rider/riderOrdersApi.ts's deliver mutation). */
  deliveryPin?: string | null;
  deliveredAt?: string | null;
  riderInfo?: RiderInfo | null;
  /** Only sent to riders: what this job pays them. */
  riderPay?: number | null;
  createdAt?: string;
  updatedAt?: string;
}

/** Input for the dev mock only: real orders are created by checkout (features/checkout/). */
export interface MockOrderInput {
  customerId: string;
  restaurantId: string;
  items: OrderItem[];
  subtotalAmount: number;
  deliveryFee: number;
  serviceFee: number;
  vatAmount: number;
  totalAmount: number;
  walletPortion: number;
  paymentReference: string;
  deliveryAddress?: string;
}
