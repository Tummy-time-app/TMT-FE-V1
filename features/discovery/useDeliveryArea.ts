"use client";

import { skipToken } from "@reduxjs/toolkit/query/react";
import { useMemo } from "react";
import { useAuth } from "@/features/auth/hooks";
import type { Restaurant } from "@/features/restaurants/types";
import { feeForDistance, roadDistanceKm, storePin } from "@/lib/deliveryFee";
import { useProfile } from "@/lib/ProfileContext";
import { useGetCoverageQuery, useListAddressesQuery } from "./discoveryApi";

export type AreaStore = Pick<Restaurant, "state" | "latitude" | "longitude">;

/**
 * Where the customer wants delivery, from the address they picked or else
 * their default saved one. Stores only deliver inside their own state and up
 * to a distance, so lists leave out the others. `state` is null until there is
 * an address in a delivery zone, and then every store is shown.
 */
export function useDeliveryArea() {
  const { isAuthenticated } = useAuth();
  const { profile, isHydrated } = useProfile();
  const picked = profile.address;
  const { data: saved = [], isLoading: loadingSaved } = useListAddressesQuery(undefined, { skip: !isAuthenticated || !isHydrated || !!picked.line1 });
  const fallback = picked.line1 ? undefined : (saved.find((a) => a.isDefault) ?? saved[0]);

  const lat = picked.lat ?? (fallback?.latitude ? Number(fallback.latitude) : undefined);
  const lng = picked.lng ?? (fallback?.longitude ? Number(fallback.longitude) : undefined);
  const hasPin = lat !== undefined && lng !== undefined;
  const city = picked.city.trim();

  const { data: coverage, isLoading: checking } = useGetCoverageQuery(
    hasPin ? { latitude: lat, longitude: lng } : city ? { city } : skipToken,
  );
  const zone = coverage?.zone ?? null;
  const pricing = coverage?.pricing ?? null;
  const state = zone?.state ?? null;

  const rules = useMemo(() => {
    const distanceKm = (store: AreaStore) => {
      const pin = storePin(store);
      return pin && lat !== undefined && lng !== undefined ? roadDistanceKm(pin, { lat, lng }) : null;
    };
    const isTooFar = (store: AreaStore) => {
      const km = distanceKm(store);
      return !!pricing && km !== null && km > pricing.maxKm;
    };
    return {
      distanceKm,
      /** In the right state, but further away than stores there deliver. */
      isTooFar,
      delivers: (store: AreaStore) => !state || (store.state === state && !isTooFar(store)),
      /** What delivery from this store costs. Null until the customer's own spot is known. */
      feeFor: (store: AreaStore) => {
        const km = distanceKm(store);
        if (km !== null) return pricing && feeForDistance(km, pricing);
        // Stores that aren't on the map yet charge the zone's flat fee.
        return zone && !storePin(store) ? Number(zone.deliveryFee) : null;
      },
    };
  }, [lat, lng, state, pricing, zone]);

  return {
    ...rules,
    state,
    pricing,
    zoneId: zone?.id,
    /** Still working out the state, so lists should wait rather than show stores from elsewhere. */
    isChecking: !isHydrated || loadingSaved || checking,
    /** For the home feed. */
    feedArgs: hasPin ? { lat, lng } : zone ? { zoneId: zone.id } : undefined,
    /** For search, which needs the zone as well. */
    searchArgs: { zoneId: zone?.id, ...(hasPin ? { lat, lng } : {}) },
  };
}
