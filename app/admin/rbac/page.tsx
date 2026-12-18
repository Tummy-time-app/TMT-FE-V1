import type { Metadata } from "next";
import { AdminPortalShell } from "@/components/admin-portal/AdminPortalShell";
import { RbacView } from "@/components/admin-portal/Governance";

export const metadata: Metadata = { title: "Access control - Admin" };

export default function Page() {
  return (
    <AdminPortalShell active="rbac">
      <RbacView />
    </AdminPortalShell>
  );
}
