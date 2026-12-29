"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/features/auth/hooks";
import { canUseAllPortals, hasRole } from "@/features/auth/roleHome";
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
 * (same pattern as onboarding/orders). A logged-in account without a vendor
 * role isn't bounced: JoinPortal offers to add it.
 */
export function useVendorGuard() {
  const router = useRouter();
  const { user, isAuthenticated, isSessionLoading } = useAuth();

  useEffect(() => {
    if (!isSessionLoading && !isAuthenticated) {
      router.replace("/vendor/login");
    }
  }, [isSessionLoading, isAuthenticated, router]);

  const isAdmin = canUseAllPortals(user?.role);
  const isVendor = isAdmin || hasRole(user, VENDOR_ROLES);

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
