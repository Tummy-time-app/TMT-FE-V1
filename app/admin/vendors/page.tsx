import type { Metadata } from "next";
import { AdminPortalShell } from "@/components/admin-portal/AdminPortalShell";
import { AdminVendorsView } from "@/components/admin-portal/AdminVendorsView";

export const metadata: Metadata = { title: "Vendors · Admin" };

export default function Page() {
  return (
    <AdminPortalShell active="vendors">
      <AdminVendorsView />
    </AdminPortalShell>
  );
}
