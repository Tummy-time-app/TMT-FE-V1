import type { Metadata } from "next";
import { AdminPortalShell } from "@/components/admin-portal/AdminPortalShell";
import { ApprovalsView } from "@/components/admin-portal/Governance";

export const metadata: Metadata = { title: "Approvals · Admin" };

export default function Page() {
  return (
    <AdminPortalShell active="approvals">
      <ApprovalsView />
    </AdminPortalShell>
  );
}
