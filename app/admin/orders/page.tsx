import type { Metadata } from "next";
import { AdminPortalShell } from "@/components/admin-portal/AdminPortalShell";
import { AdminOrdersView } from "@/components/admin-portal/AdminOrdersView";

export const metadata: Metadata = { title: "Orders · Admin" };

export default function Page() {
  return (
    <AdminPortalShell active="orders">
      <AdminOrdersView />
    </AdminPortalShell>
  );
}
