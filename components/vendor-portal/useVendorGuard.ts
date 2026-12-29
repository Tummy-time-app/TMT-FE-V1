"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/features/auth/hooks";
import { canUseAllPortals } from "@/features/auth/roleHome";
import { useGetAllStoresQuery, useGetMyStoresQuery, useGetStaffStoresQuery } from "@/features/vendor/vendorApi";
import type { UserRole } from "@/features/auth/types";

export const VENDOR_ROLES: UserRole[] = [
  "restaurant_owner",
  "vendor_owner",
  "vendor_manager",
  "vendor_kitchen",
  "vendor_accountant",
];

/** People the store owner added. They only work with orders; managers also manage staff. */
const STAFF_ROLES: UserRole[] = ["vendor_manager", "vendor_kitchen", "vendor_accountant"];

/**
 * Shared by every /vendor page: bounces a logged-out visitor to login
 * (same pattern as onboarding/orders), but — unlike those — a logged-in
 * customer account isn't bounced, just told this isn't a vendor account.
 * There's no way to change roles after registration (no PATCH /users/me
 * on TMT-BE-V1 at all), so a customer genuinely needs a separate vendor
 * account, not a redirect loop.
 */
export function useVendorGuard() {
  const router = useRouter();
  const { user, isAuthenticated, isSessionLoading } = useAuth();

  useEffect(() => {
    if (!isSessionLoading && !isAuthenticated) {
      router.replace("/login?redirect=/vendor");
    }
  }, [isSessionLoading, isAuthenticated, router]);

  const isAdmin = canUseAllPortals(user?.role);
  const isVendor = isAdmin || (!!user && VENDOR_ROLES.includes(user.role));

  return {
    user,
    isAuthenticated,
    isSessionLoading,
    isVendor,
    /** A full-access admin, who sees every store rather than their own. */
    isAdmin,
    isStaff: !!user && STAFF_ROLES.includes(user.role),
    isManager: user?.role === "vendor_manager",
    /** Accountants can see orders but not act on them. */
    canWorkOrders: user?.role !== "vendor_accountant",
    isReady: !isSessionLoading && isAuthenticated,
  };
}

/** The stores this account can open: their own, the ones they work at, or every store for an admin. */
export function useManagedStores() {
  const { user, isReady, isVendor, isAdmin, isStaff } = useVendorGuard();
  const mine = useGetMyStoresQuery(user?.id ?? "", { skip: !isReady || !isVendor || isAdmin || isStaff });
  const all = useGetAllStoresQuery(user?.id ?? "", { skip: !isReady || !isAdmin });
  const work = useGetStaffStoresQuery(user?.id ?? "", { skip: !isReady || !isStaff });
  return isAdmin ? all : isStaff ? work : mine;
}
