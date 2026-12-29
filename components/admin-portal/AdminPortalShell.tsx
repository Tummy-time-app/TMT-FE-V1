"use client";

import type { ReactNode } from "react";
import { useListApprovalsQuery } from "@/features/admin/governanceApi";
import { PortalLoading, PortalShell, WrongRole } from "@/components/shell/PortalShell";
import { useAdminGuard } from "./useAdminGuard";

export type AdminSection =
  | "dashboard" | "orders" | "customers" | "vendors" | "riders" | "shopper-requests" | "rewards" | "payouts" | "rider-payouts"
  | "approvals" | "audit" | "config" | "rbac" | "zones" | "synonyms";

const TITLES: Record<AdminSection, string> = {
  dashboard: "Overview", orders: "Orders", customers: "Customers", vendors: "Vendors", riders: "Riders", "shopper-requests": "Shopper requests",
  rewards: "Rewards", payouts: "Store payouts", "rider-payouts": "Rider payouts", approvals: "Approvals", audit: "Audit log", config: "Configuration", rbac: "Access control", zones: "Delivery zones", synonyms: "Search synonyms",
};

export function AdminPortalShell({ active, children }: { active: AdminSection; children: ReactNode }) {
  const { user, isReady, isSessionLoading, isAdmin } = useAdminGuard();
  const { data: pending = [] } = useListApprovalsQuery("pending", { skip: !isReady || !isAdmin, pollingInterval: 60000 });

  if (isSessionLoading || !isReady) return <PortalLoading />;
  if (!isAdmin) return <WrongRole accent="admin" title="Staff only" body="This console is for TummyTime operations staff." cta={{ href: "/admin/login", label: "Staff sign in" }} />;

  return (
    <PortalShell
      accent="admin"
      role={user?.role.replace(/_/g, " ") ?? "Admin"}
      title={TITLES[active]}
      nav={[
        { items: [{ href: "/admin", label: "Overview", icon: "grid", exact: true }] },
        {
          label: "Operations",
          items: [
            { href: "/admin/orders", label: "Orders", icon: "receipt" },
            { href: "/admin/customers", label: "Customers", icon: "users" },
            { href: "/admin/vendors", label: "Vendors", icon: "store" },
            { href: "/admin/riders", label: "Riders", icon: "bike" },
            { href: "/admin/shopper-requests", label: "Shopper requests", icon: "basket" },
            { href: "/admin/rewards", label: "Rewards", icon: "gift" },
            { href: "/admin/payouts", label: "Store payouts", icon: "bank" },
            { href: "/admin/rider-payouts", label: "Rider payouts", icon: "wallet" },
          ],
        },
        {
          label: "Governance",
          items: [
            { href: "/admin/approvals", label: "Approvals", icon: "approve", badge: pending.length || null },
            { href: "/admin/audit", label: "Audit log", icon: "history" },
            { href: "/admin/config", label: "Configuration", icon: "sliders" },
            { href: "/admin/rbac", label: "Access control", icon: "key" },
          ],
        },
        {
          label: "Platform",
          items: [
            { href: "/admin/zones", label: "Delivery zones", icon: "map" },
            { href: "/admin/synonyms", label: "Search synonyms", icon: "search" },
          ],
        },
      ]}
    >
      {children}
    </PortalShell>
  );
}
