import type { Metadata } from "next";
import { AdminPortalShell } from "@/components/admin-portal/AdminPortalShell";
import { AdminShopperRequestsView } from "@/components/admin-portal/AdminShopperRequestsView";

export const metadata: Metadata = { title: "Shopper requests - Admin" };

export default function Page() {
  return (
    <AdminPortalShell active="shopper-requests">
      <AdminShopperRequestsView />
    </AdminPortalShell>
  );
}
