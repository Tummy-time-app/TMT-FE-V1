import type { Metadata } from "next";
import { AdminPortalShell } from "@/components/admin-portal/AdminPortalShell";
import { AdminCustomersView } from "@/components/admin-portal/AdminCustomersView";

export const metadata: Metadata = { title: "People - Admin" };

export default function Page() {
  return (
    <AdminPortalShell active="customers">
      <AdminCustomersView />
    </AdminPortalShell>
  );
}
