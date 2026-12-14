import type { Metadata } from "next";
import { AdminPortalShell } from "@/components/admin-portal/AdminPortalShell";
import { AuditLogView } from "@/components/admin-portal/Governance";

export const metadata: Metadata = { title: "Audit log · Admin" };

export default function Page() {
  return (
    <AdminPortalShell active="audit">
      <AuditLogView />
    </AdminPortalShell>
  );
}
