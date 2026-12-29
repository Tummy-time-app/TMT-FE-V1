/**
 * Mirrors TMT-BE-V1's rider_profiles table (services/user-service/src/db/
 * schema.ts) and the rider-owned order-transition endpoints added to
 * order-service's routes/riderOrders.ts. Built alongside the Rider app.
 */

import type { PayoutBase } from "@/features/vendor/types";

export type VehicleType = "bicycle" | "motorcycle" | "car" | "van";
export type RiderVerificationStatus = "pending" | "verified" | "rejected";

export interface RiderProfile {
  id: string;
  userId: string;
  vehicleType: VehicleType;
  plateNumber?: string | null;
  /** The state they ride in, and get jobs in. */
  state?: string | null;
  verificationStatus: RiderVerificationStatus;
  isOnline: boolean;
  rating: number;
  currentLat?: number | null;
  currentLng?: number | null;
}

/* Earnings & payouts: order-service riderPayoutService.ts */
export interface RiderDelivery {
  orderId: string;
  /** Null for a delivery made as an admin, which isn’t paid. */
  amount: number | null;
  deliveredAt: string;
}

export interface RiderEarnings {
  /** Everything earned so far, paid out or not. */
  total: number;
  /** From past weeks, so it can be paid now. */
  ready: { orders: number; net: number };
  /** This week's deliveries. */
  waiting: { orders: number; net: number };
  onTheWay: number;
  paidOut: number;
  /** Newest first. */
  deliveries: RiderDelivery[];
  payouts: PayoutBase[];
}
