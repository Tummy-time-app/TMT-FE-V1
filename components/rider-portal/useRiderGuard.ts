"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/features/auth/hooks";
import { useGetRiderProfileQuery } from "@/features/rider/riderProfileApi";
import { canUseAllPortals, hasRole } from "@/features/auth/roleHome";
import type { UserRole } from "@/features/auth/types";

export const RIDER_ROLES: UserRole[] = ["rider"];

/**
 * Mirrors components/vendor-portal/useVendorGuard.ts exactly — bounces a
 * logged-out visitor to login, but a logged-in account without the rider role
 * isn't bounced: JoinPortal offers to add it. Additionally fetches
 * the rider's profile so RiderPortalShell can gate on verification status —
 * riders have that extra step vendors don't.
 */
export function useRiderGuard() {
  const router = useRouter();
  const { user, isAuthenticated, isSessionLoading } = useAuth();

  useEffect(() => {
    if (!isSessionLoading && !isAuthenticated) {
      router.replace("/rider/login");
    }
  }, [isSessionLoading, isAuthenticated, router]);

  const isAdmin = canUseAllPortals(user?.role);
  const isRider = isAdmin || hasRole(user, RIDER_ROLES);

  const { data: riderProfile, isLoading: isLoadingProfile } = useGetRiderProfileQuery(user?.id ?? "", { skip: !isRider || isAdmin });

  return {
    user,
    isAuthenticated,
    isSessionLoading,
    isRider,
    /** A full-access admin. They have no rider profile, so verification and going online don't apply. */
    isAdmin,
    /** Whether delivery jobs should load. */
    canSeeJobs: isAdmin || !!riderProfile?.isOnline,
    riderProfile,
    isLoadingProfile,
    isReady: !isSessionLoading && isAuthenticated,
  };
}
