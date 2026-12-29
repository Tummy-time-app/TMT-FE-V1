import type { Metadata } from "next";
import { AdminPortalShell } from "@/components/admin-portal/AdminPortalShell";
import { AdminPayoutsView } from "@/components/admin-portal/AdminPayoutsView";

export const metadata: Metadata = { title: "Rider payouts - Admin" };

export default function Page() {
  return (
    <AdminPortalShell active="rider-payouts">
      <AdminPayoutsView kind="rider" />
    </AdminPortalShell>
  );
}
