import type { LatLng } from "@/components/maps/types";

/** What delivery costs in one state. Set by an admin on the Delivery zones page. */
export interface DeliveryPricing {
  baseFee: number;
  baseKm: number;
  perKmFee: number;
  maxKm: number;
}

/** Roads are longer than a straight line on the map. */
const ROAD_FACTOR = 1.3;
const FEE_STEP = 50;

/**
 * The same sums as restaurant-service's deliveryPricing.ts, so lists can show
 * a fee before anything is in the bag. The bag always shows the server's own.
 */
export function roadDistanceKm(a: LatLng, b: LatLng): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h))) * ROAD_FACTOR;
}

export function feeForDistance(km: number, pricing: DeliveryPricing): number {
  const extra = Math.max(0, km - pricing.baseKm) * pricing.perKmFee;
  return pricing.baseFee + Math.round(extra / FEE_STEP) * FEE_STEP;
}

/** Where a store put itself on the map, or null if it hasn't yet. */
export function storePin(store: { latitude?: string | number | null; longitude?: string | number | null }): LatLng | null {
  if (store.latitude == null || store.longitude == null) return null;
  return { lat: Number(store.latitude), lng: Number(store.longitude) };
}
