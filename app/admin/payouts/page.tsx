import type { Metadata } from "next";
import { AdminPortalShell } from "@/components/admin-portal/AdminPortalShell";
import { AdminPayoutsView } from "@/components/admin-portal/AdminPayoutsView";

export const metadata: Metadata = { title: "Store payouts - Admin" };

export default function Page() {
  return (
    <AdminPortalShell active="payouts">
      <AdminPayoutsView kind="store" />
    </AdminPortalShell>
  );
}
