"use client";

import { skipToken } from "@reduxjs/toolkit/query/react";
import { useAuth } from "@/features/auth/hooks";
import { useProfile } from "@/lib/ProfileContext";
import { useGetCoverageQuery, useListAddressesQuery } from "./discoveryApi";

/**
 * Where the customer wants delivery, from the address they picked or else
 * their default saved one. Stores only deliver inside their own state, so
 * lists leave out the others. `state` is null until there is an address in a
 * delivery zone, and then every store is shown.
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
  const state = zone?.state ?? null;
  return {
    state,
    zoneId: zone?.id,
    /** Still working out the state, so lists should wait rather than show stores from elsewhere. */
    isChecking: !isHydrated || loadingSaved || checking,
    delivers: (store: { state?: string | null }) => !state || store.state === state,
    /** For the home feed. */
    feedArgs: hasPin ? { lat, lng } : zone ? { zoneId: zone.id } : undefined,
  };
}
